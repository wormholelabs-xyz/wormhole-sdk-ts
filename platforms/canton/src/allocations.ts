// CIP-0056 allocations: the argument of AllocationFactory_Allocate, and the allocations of a
// party read through the Allocation interface view.
import type { DamlJson } from "./codec.js";
import {
  decodeTime,
  encodeContractId,
  encodeDecimal,
  encodeParty,
  encodeText,
  encodeTime,
} from "./codec.js";
import {
  ALLOCATIONS_MAX,
  ALLOCATION_INTERFACE_ID,
  ALLOCATION_INTERFACE_MODULE_AND_ENTITY,
  DAML_DECIMAL_SCALE,
} from "./constants.js";
import type { CantonLedgerClient } from "./ledger.js";
import { parseActiveContracts } from "./ledger.js";
import type { ChoiceContextJson } from "./registry.js";
import type { CantonInstrumentId } from "./types.js";
import { parseCantonContractId, parseCantonPartyId } from "./types.js";

/** Choices of the CIP-0056 allocation interfaces that this SDK exercises */
export const ALLOCATION_CHOICES = {
  Allocate: "AllocationFactory_Allocate",
  Withdraw: "Allocation_Withdraw",
} as const;

const EMPTY_METADATA: DamlJson = { values: {} };

/** Raw units of `decimals` digits as Daml Decimal text, with all `decimals` fractional digits */
export function decimalFromRaw(raw: bigint, decimals: number = DAML_DECIMAL_SCALE): string {
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > DAML_DECIMAL_SCALE)
    throw new Error(`invalid decimals ${decimals}`);
  if (raw < 0n) throw new Error(`a Decimal amount must not be negative, got ${raw}`);
  if (decimals === 0) return `${raw}.0`;
  const digits = raw.toString().padStart(decimals + 1, "0");
  return `${digits.slice(0, -decimals)}.${digits.slice(-decimals)}`;
}

/** One allocation with one transfer leg, as AllocationFactory_Allocate takes it */
export interface AllocationRequest {
  /** The instrument and its admin; the admin is the `expectedAdmin` of the choice */
  instrumentId: CantonInstrumentId;
  sender: string;
  receiver: string;
  /** The party that executes the settlement */
  executor: string;
  /** Daml Decimal text */
  amount: string;
  /** Id of the settlement reference; with it the sender finds the allocation again */
  reference: string;
  transferLegId: string;
  /** Must be in the past at the ledger time of the transaction */
  requestedAt: Date;
  allocateBefore: Date;
  /** Not before `allocateBefore` */
  settleBefore: Date;
  inputHoldingCids: readonly string[];
}

/**
 * The argument of AllocationFactory_Allocate. Without `context`, `extraArgs` is empty: this is
 * the form that the registry API takes as `choiceArguments`.
 */
export function allocateArgument(
  request: AllocationRequest,
  context?: ChoiceContextJson,
): DamlJson {
  if (request.settleBefore.getTime() < request.allocateBefore.getTime())
    throw new Error("settleBefore must not be before allocateBefore");
  if (request.reference === "") throw new Error("The settlement reference must not be empty");
  const requestedAt = encodeTime(request.requestedAt);
  return {
    expectedAdmin: encodeParty(request.instrumentId.admin),
    allocation: {
      settlement: {
        executor: encodeParty(request.executor),
        settlementRef: { id: encodeText(request.reference), cid: null },
        requestedAt,
        allocateBefore: encodeTime(request.allocateBefore),
        settleBefore: encodeTime(request.settleBefore),
        meta: EMPTY_METADATA,
      },
      transferLegId: encodeText(request.transferLegId),
      transferLeg: {
        sender: encodeParty(request.sender),
        receiver: encodeParty(request.receiver),
        amount: encodeDecimal(request.amount),
        instrumentId: {
          admin: encodeParty(request.instrumentId.admin),
          id: encodeText(request.instrumentId.id),
        },
        meta: EMPTY_METADATA,
      },
    },
    requestedAt,
    inputHoldingCids: request.inputHoldingCids.map(encodeContractId),
    extraArgs: {
      context: (context ?? { values: {} }) as unknown as DamlJson,
      meta: EMPTY_METADATA,
    },
  };
}

/** An active allocation, from its Allocation interface view. The view has the trust of an RPC read. */
export interface CantonAllocation {
  contractId: string;
  synchronizerId: string;
  /** Signatories of the contract; the instrument admin must be one of them */
  signatories: string[];
  executor: string;
  /** Id of the settlement reference */
  reference: string;
  transferLegId: string;
  sender: string;
  receiver: string;
  /** Daml Decimal text */
  amount: string;
  instrumentId: CantonInstrumentId;
  allocateBefore: Date;
  settleBefore: Date;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function interfaceModuleAndEntity(interfaceId: string): string {
  const parts = interfaceId.split(":");
  return parts.length === 3 ? `${parts[1]}:${parts[2]}` : "";
}

/**
 * Allocations that `sender` funds, from an active-contracts response read with the Allocation
 * interface filter and its view. An entry without a complete Allocation view, or with another
 * sender, is skipped.
 */
export function parseAllocations(activeContracts: unknown, sender: string): CantonAllocation[] {
  const contracts = parseActiveContracts(activeContracts);
  if (contracts.length > ALLOCATIONS_MAX)
    throw new Error(`the party has more than ${ALLOCATIONS_MAX} allocations`);
  const allocations: CantonAllocation[] = [];
  for (const { createdEvent, synchronizerId } of contracts) {
    const view = (createdEvent.interfaceViews ?? []).find(
      (candidate) =>
        isObject(candidate) &&
        typeof candidate.interfaceId === "string" &&
        interfaceModuleAndEntity(candidate.interfaceId) === ALLOCATION_INTERFACE_MODULE_AND_ENTITY,
    );
    const viewValue = view?.viewValue;
    const specification = isObject(viewValue) ? viewValue["allocation"] : undefined;
    if (!isObject(specification)) continue;
    const settlement = specification["settlement"];
    const leg = specification["transferLeg"];
    if (!isObject(settlement) || !isObject(leg) || leg["sender"] !== sender) continue;
    const reference = settlement["settlementRef"];
    const instrumentId = leg["instrumentId"];
    if (
      typeof settlement["executor"] !== "string" ||
      !isObject(reference) ||
      typeof reference["id"] !== "string" ||
      typeof specification["transferLegId"] !== "string" ||
      typeof leg["receiver"] !== "string" ||
      typeof leg["amount"] !== "string" ||
      !isObject(instrumentId) ||
      typeof instrumentId["admin"] !== "string" ||
      typeof instrumentId["id"] !== "string"
    )
      continue;
    let allocateBefore: Date;
    let settleBefore: Date;
    try {
      allocateBefore = decodeTime(settlement["allocateBefore"]);
      settleBefore = decodeTime(settlement["settleBefore"]);
    } catch {
      continue;
    }
    allocations.push({
      contractId: parseCantonContractId(createdEvent.contractId),
      synchronizerId,
      signatories: Array.isArray(createdEvent.signatories)
        ? createdEvent.signatories.filter((party): party is string => typeof party === "string")
        : [],
      executor: settlement["executor"],
      reference: reference["id"],
      transferLegId: specification["transferLegId"],
      sender,
      receiver: leg["receiver"],
      amount: leg["amount"],
      instrumentId: { admin: parseCantonPartyId(instrumentId["admin"]), id: instrumentId["id"] },
      allocateBefore,
      settleBefore,
    });
  }
  return allocations;
}

/**
 * Reads the active allocations that the party funds, through the Allocation interface view. The
 * request has no paging (see CantonLedgerClient.activeContractsResponse).
 */
export async function readAllocations(
  ledger: CantonLedgerClient,
  sender: string,
): Promise<CantonAllocation[]> {
  const response = await ledger.activeContractsResponse(sender, {
    kind: "interface",
    interfaceId: ALLOCATION_INTERFACE_ID,
    includeInterfaceView: true,
  });
  return parseAllocations(response, sender);
}
