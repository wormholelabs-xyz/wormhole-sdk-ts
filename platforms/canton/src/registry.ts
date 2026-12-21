// The off-ledger API of a CIP-0056 token registry (the OpenAPI of the token standard): the factory
// and the choice context that a registry's on-ledger choice needs. A registry service is trusted
// for liveness only. It names a factory contract, and the code of that contract runs with the
// authority of the caller's party, so the caller must check the factory against the instrument
// admin (checkRegistryFactory) before it exercises a choice on it.
import { readCreatedEventBlob } from "./blob.js";
import type { DamlJson } from "./codec.js";
import {
  REGISTRY_DISCLOSED_CONTRACTS_MAX,
  REGISTRY_REQUEST_TIMEOUT_MS,
  REGISTRY_RESPONSE_MAX_BYTES,
} from "./constants.js";
import type { FetchFunction } from "./ledger.js";
import { errorBodyExcerpt, fetchJsonBounded } from "./ledger.js";
import { parseCantonContractId, parseCantonPartyId } from "./types.js";
import type { DisclosedContractRef } from "./unsignedTransaction.js";

/** Splice.Api.Token.MetadataV1.ChoiceContext in JSON Ledger API form */
export interface ChoiceContextJson {
  values: { [key: string]: DamlJson };
}

/** The context of one registry choice: the value of `extraArgs.context`, and the contracts to disclose */
export interface RegistryChoiceContext {
  choiceContextData: ChoiceContextJson;
  disclosedContracts: DisclosedContractRef[];
}

/** A factory contract of the registry and the context of the choice on it */
export interface RegistryFactory {
  /** Contract id of the contract that implements the factory interface */
  factoryId: string;
  choiceContext: RegistryChoiceContext;
}

export type RegistryTransferKind = "self" | "direct" | "offer";

/** A transfer factory: `transferKind` says whether the receiver must accept the transfer */
export interface RegistryTransferFactory extends RegistryFactory {
  transferKind: RegistryTransferKind;
}

/** Routes of the token standard's registry API, version 1 */
export const REGISTRY_ROUTES = {
  allocationFactory: "/registry/allocation-instruction/v1/allocation-factory",
  transferFactory: "/registry/transfer-instruction/v1/transfer-factory",
  allocationExecuteTransferContext: (allocationContractId: string) =>
    `/registry/allocations/v1/${allocationContractId}/choice-contexts/execute-transfer`,
  allocationWithdrawContext: (allocationContractId: string) =>
    `/registry/allocations/v1/${allocationContractId}/choice-contexts/withdraw`,
} as const;

/** A request the registry refused or could not serve */
export class TokenRegistryError extends Error {
  constructor(
    readonly route: string,
    readonly status: number,
    /** The start of the registry's answer */
    readonly body: string,
  ) {
    super(`token registry ${route} answered HTTP ${status}${body ? `: ${body}` : ""}`);
    this.name = "TokenRegistryError";
  }
}

export interface CantonTokenRegistryOptions {
  /**
   * Base URL of the registry API; the routes (REGISTRY_ROUTES) are appended to it. For Canton
   * Coin it is the URL of a Scan. No credential is sent.
   */
  baseUrl: string;
  fetch?: FetchFunction;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

function parseDisclosedContract(value: unknown, route: string): DisclosedContractRef {
  if (
    !isObject(value) ||
    typeof value["templateId"] !== "string" ||
    typeof value["contractId"] !== "string" ||
    typeof value["createdEventBlob"] !== "string" ||
    typeof value["synchronizerId"] !== "string" ||
    value["synchronizerId"] === ""
  )
    throw new Error(`token registry ${route} returned a malformed disclosed contract`);
  if (!BASE64.test(value["createdEventBlob"]))
    throw new Error(`token registry ${route} returned a created event blob that is not base64`);
  // The debug fields of the API are dropped: nothing may rely on them.
  return {
    templateId: value["templateId"],
    contractId: parseCantonContractId(value["contractId"]),
    createdEventBlob: value["createdEventBlob"],
    synchronizerId: value["synchronizerId"],
  };
}

function parseChoiceContext(value: unknown, route: string): RegistryChoiceContext {
  if (!isObject(value)) throw new Error(`token registry ${route} returned no choice context`);
  const data = value["choiceContextData"];
  if (!isObject(data) || !isObject(data["values"]))
    throw new Error(`token registry ${route} returned a choice context without values`);
  const disclosed = value["disclosedContracts"];
  if (!Array.isArray(disclosed) || disclosed.length > REGISTRY_DISCLOSED_CONTRACTS_MAX)
    throw new Error(
      `token registry ${route} returned ${
        Array.isArray(disclosed) ? disclosed.length : "no list of"
      } disclosed contracts; expected at most ${REGISTRY_DISCLOSED_CONTRACTS_MAX}`,
    );
  return {
    choiceContextData: { values: data["values"] as { [key: string]: DamlJson } },
    disclosedContracts: disclosed.map((contract) => parseDisclosedContract(contract, route)),
  };
}

function parseFactory(value: unknown, route: string): RegistryFactory {
  if (!isObject(value) || typeof value["factoryId"] !== "string")
    throw new Error(`token registry ${route} returned no factoryId`);
  return {
    factoryId: parseCantonContractId(value["factoryId"]),
    choiceContext: parseChoiceContext(value["choiceContext"], route),
  };
}

/**
 * Client of a token registry's off-ledger API. Each response is read within a time and a size
 * bound and checked for its shape. The content is not trusted: see checkRegistryFactory and
 * checkRegistryDisclosures.
 */
export class CantonTokenRegistry {
  private readonly baseUrl: string;
  private readonly fetchFunction: FetchFunction | undefined;

  constructor(options: CantonTokenRegistryOptions) {
    const parsed = new URL(options.baseUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:")
      throw new Error(`Token registry URL must be http or https, got ${parsed.protocol}`);
    if (parsed.search !== "" || parsed.hash !== "")
      throw new Error("Token registry URL must not have a query or a fragment");
    this.baseUrl = `${parsed.origin}${parsed.pathname.replace(/\/+$/, "")}`;
    this.fetchFunction = options.fetch;
  }

  private async post(route: string, body: unknown): Promise<unknown> {
    const response = await fetchJsonBounded(
      `${this.baseUrl}${route}`,
      {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify(body),
      },
      { timeoutMs: REGISTRY_REQUEST_TIMEOUT_MS, maxBytes: REGISTRY_RESPONSE_MAX_BYTES },
      this.fetchFunction,
    );
    if (response.status !== 200)
      throw new TokenRegistryError(route, response.status, errorBodyExcerpt(response.text));
    return response.json;
  }

  /**
   * The factory and the context for AllocationFactory_Allocate. `choiceArguments` are the
   * arguments of the choice in JSON Ledger API form, with an empty `extraArgs`.
   */
  async allocationFactory(choiceArguments: DamlJson): Promise<RegistryFactory> {
    const route = REGISTRY_ROUTES.allocationFactory;
    return parseFactory(
      await this.post(route, { choiceArguments, excludeDebugFields: true }),
      route,
    );
  }

  /**
   * The factory and the context for TransferFactory_Transfer. `choiceArguments` are the arguments
   * of the choice in JSON Ledger API form, with an empty `extraArgs`.
   */
  async transferFactory(choiceArguments: DamlJson): Promise<RegistryTransferFactory> {
    const route = REGISTRY_ROUTES.transferFactory;
    const json = await this.post(route, { choiceArguments, excludeDebugFields: true });
    const transferKind = isObject(json) ? json["transferKind"] : undefined;
    if (transferKind !== "self" && transferKind !== "direct" && transferKind !== "offer")
      throw new Error(`token registry ${route} returned no known transferKind`);
    return { ...parseFactory(json, route), transferKind };
  }

  /** The context for Allocation_ExecuteTransfer on an allocation */
  async allocationExecuteTransferContext(
    allocationContractId: string,
  ): Promise<RegistryChoiceContext> {
    const route = REGISTRY_ROUTES.allocationExecuteTransferContext(
      parseCantonContractId(allocationContractId),
    );
    return parseChoiceContext(await this.post(route, { excludeDebugFields: true }), route);
  }

  /** The context for Allocation_Withdraw on an allocation */
  async allocationWithdrawContext(allocationContractId: string): Promise<RegistryChoiceContext> {
    const route = REGISTRY_ROUTES.allocationWithdrawContext(
      parseCantonContractId(allocationContractId),
    );
    return parseChoiceContext(await this.post(route, { excludeDebugFields: true }), route);
  }
}

/**
 * Checks that each disclosed contract of a registry answer is the contract its blob describes:
 * the contract id and the template id of the blob envelope equal the served ones. Throws when
 * one contract id comes twice.
 */
export function checkRegistryDisclosures(contracts: readonly DisclosedContractRef[]): void {
  const seen = new Set<string>();
  for (const contract of contracts) {
    if (seen.has(contract.contractId))
      throw new Error(`The registry disclosed contract ${contract.contractId} twice`);
    seen.add(contract.contractId);
    const envelope = readCreatedEventBlob(contract.createdEventBlob);
    if (envelope.contractId !== contract.contractId)
      throw new Error(
        `The registry disclosed contract ${contract.contractId} with the blob of ${envelope.contractId}`,
      );
    if (envelope.templateId !== contract.templateId)
      throw new Error(
        `The registry disclosed contract ${contract.contractId} as ${contract.templateId}, but its blob has template ${envelope.templateId}`,
      );
  }
}

/**
 * Checks a factory that a registry named, before a choice is exercised on it. The code of the
 * factory contract runs with the authority of the party that exercises the choice. A registry
 * service can name any contract, also one of a template that its operator wrote. The instrument
 * admin's signature on the contract cannot be forged, so the factory must be disclosed and the
 * admin must sign it. `admin` must come from a trusted source (for a fee, the fee instrument of
 * the anchored CoreState). Also checks the other disclosed contracts (checkRegistryDisclosures).
 * Returns the disclosed factory.
 */
export function checkRegistryFactory(
  factory: RegistryFactory,
  admin: string,
): DisclosedContractRef {
  parseCantonPartyId(admin);
  checkRegistryDisclosures(factory.choiceContext.disclosedContracts);
  const disclosed = factory.choiceContext.disclosedContracts.find(
    (contract) => contract.contractId === factory.factoryId,
  );
  if (!disclosed)
    throw new Error(
      `The registry did not disclose its factory ${factory.factoryId}, so the signature of the instrument admin ${admin} cannot be checked`,
    );
  const envelope = readCreatedEventBlob(disclosed.createdEventBlob);
  if (!envelope.signatories.includes(admin))
    throw new Error(
      `The registry's factory ${factory.factoryId} is not signed by the instrument admin ${admin}`,
    );
  return disclosed;
}
