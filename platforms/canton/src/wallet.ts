// A CIP-0103 (dApp API) wallet provider and the parsers of its answers. Evidence for the wallet
// behavior: canton-network/wallet a67e9cd (dapp-sdk, wallet gateway, browser extension).
import { isDefiniteRefusalLedgerCode, isInactiveContractLedgerCode } from "./ledgerErrorCodes.js";
import { parseCantonPartyId } from "./types.js";

/**
 * The request function of a CIP-0103 provider. The connected provider of
 * @canton-network/dapp-sdk and the browser extension provider (window.canton) have it. A raw
 * remote gateway provider does not work: it has no prepareExecuteAndWait.
 */
export interface CantonWalletProvider {
  request(args: { method: string; params?: unknown }): Promise<unknown>;
}

export type CantonWalletAccountStatus = "initialized" | "allocated" | "removed";

/** The wallet account fields this SDK reads */
export interface CantonWalletAccount {
  partyId: string;
  networkId: string;
  primary: boolean;
  status: CantonWalletAccountStatus;
  disabled: boolean;
}

const WALLET_ACCOUNT_STATUSES: ReadonlySet<string> = new Set([
  "initialized",
  "allocated",
  "removed",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Parses a Wallet of the dApp API (getPrimaryAccount, listAccounts); an absent `disabled` is false */
export function parseWalletAccount(value: unknown): CantonWalletAccount {
  if (!isRecord(value)) throw new Error("The wallet account is not an object");
  const { partyId, networkId, primary, status, disabled } = value;
  if (typeof partyId !== "string") throw new Error("The wallet account has no partyId");
  if (typeof networkId !== "string" || networkId.length === 0)
    throw new Error("The wallet account has no networkId");
  if (typeof primary !== "boolean")
    throw new Error("The wallet account field primary is not a boolean");
  if (typeof status !== "string" || !WALLET_ACCOUNT_STATUSES.has(status))
    throw new Error(`The wallet account status ${String(status)} is not a known status`);
  if (disabled !== undefined && typeof disabled !== "boolean")
    throw new Error("The wallet account field disabled is not a boolean");
  return {
    partyId: parseCantonPartyId(partyId),
    networkId,
    primary,
    status: status as CantonWalletAccountStatus,
    disabled: disabled ?? false,
  };
}

/**
 * The update id of a prepareExecuteAndWait result `{ tx: { status, commandId, payload } }`. The
 * status must be "executed" and the command id must be the one sent. Extra fields are accepted.
 */
export function parseExecutedWalletTransaction(value: unknown, commandId: string): string {
  const transaction = isRecord(value) ? value["tx"] : undefined;
  if (!isRecord(transaction)) throw new Error("The wallet result has no tx");
  if (transaction["status"] !== "executed")
    throw new Error(`The wallet result has status ${String(transaction["status"])}, not executed`);
  if (transaction["commandId"] !== commandId)
    throw new Error(
      `The wallet result is for command ${String(transaction["commandId"])}, not ${commandId}`,
    );
  const payload = transaction["payload"];
  if (!isRecord(payload)) throw new Error("The wallet result has no tx.payload");
  const updateId = payload["updateId"];
  if (typeof updateId !== "string" || updateId.length === 0)
    throw new Error("The wallet result has no tx.payload.updateId");
  return updateId;
}

/** A failed request of the wallet; `code` and `data` are those of its JSON-RPC error, if any */
export class CantonWalletRequestError extends Error {
  readonly code: number | undefined;
  readonly data: unknown;
  readonly walletMessage: string;

  constructor(
    readonly method: string,
    rejection: unknown,
  ) {
    const fields =
      isRecord(rejection) || rejection instanceof Error
        ? (rejection as Record<string, unknown>)
        : {};
    const code = Number.isSafeInteger(fields["code"]) ? (fields["code"] as number) : undefined;
    const walletMessage =
      typeof fields["message"] === "string" ? fields["message"] : String(rejection);
    super(
      `The wallet request ${method} failed${
        code === undefined ? "" : ` (code ${code})`
      }: ${walletMessage}`,
      { cause: rejection },
    );
    this.name = "CantonWalletRequestError";
    this.code = code;
    this.data = fields["data"];
    this.walletMessage = walletMessage;
  }

  /** The ledger error code in `data.code`, as the wallet forwards a JsCantonError */
  ledgerCode(): string | undefined {
    const ledgerCode = isRecord(this.data) ? this.data["code"] : undefined;
    return typeof ledgerCode === "string" ? ledgerCode : undefined;
  }
}

/** The wallet gave no answer within the timeout. The wallet request keeps running. */
export class CantonWalletTimeoutError extends Error {
  constructor(
    readonly method: string,
    readonly timeoutMs: number,
  ) {
    super(`The wallet did not answer ${method} within ${timeoutMs} ms; the request still runs`);
    this.name = "CantonWalletTimeoutError";
  }
}

/** One wallet request under a timeout. Throws CantonWalletRequestError or CantonWalletTimeoutError. */
export async function requestFromWallet(
  provider: CantonWalletProvider,
  method: string,
  params: unknown,
  timeoutMs: number,
): Promise<unknown> {
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs <= 0)
    throw new Error(`The wallet request timeout must be a positive integer, got ${timeoutMs}`);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new CantonWalletTimeoutError(method, timeoutMs)), timeoutMs);
  });
  const request = (async () => {
    try {
      return await provider.request(params === undefined ? { method } : { method, params });
    } catch (rejection) {
      throw new CantonWalletRequestError(method, rejection);
    }
  })();
  try {
    return await Promise.race([request, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/** What a failed prepareExecuteAndWait says about the command */
export type WalletSubmitOutcome = "inactiveContract" | "notCommitted" | "unknown";

/**
 * JSON-RPC codes of a request that the user or the wallet refused before any prepare. A
 * disconnect (4900, 4901) is not among them: a wallet can lose its connection after it executed.
 */
const NOT_COMMITTED_WALLET_CODES: ReadonlySet<number> = new Set([
  4001, // user rejected
  -32600,
  -32601,
  -32602,
  4100,
  4200,
]);
const WALLET_INTERNAL_ERROR_CODE = -32603;
const WALLET_TRANSACTION_REJECTED_CODE = -32003;
/**
 * A ledger code in a wallet message. The wallet gateway reports a rejected execution as
 * "<code>: <cause>", and dapp-sdk puts its own text in front: "Transaction with commandId <id>
 * failed to execute: <code>: <cause>". The first code wins.
 */
const LEDGER_CODE_IN_MESSAGE = /(?:^|\s)([A-Z][A-Z0-9_]*): /;

/** The fields of a JsCantonError that a wallet forwards as the data of its JSON-RPC error */
export interface WalletLedgerErrorBody {
  code: string;
  cause: string;
  grpcCodeValue?: unknown;
  context?: unknown;
}

/**
 * The JsCantonError in a wallet error's data. The wallet gateway forwards a ledger refusal of
 * prepare or of ledgerApi this way, as a -32603.
 */
export function walletLedgerErrorBody(data: unknown): WalletLedgerErrorBody | undefined {
  if (!isRecord(data)) return undefined;
  return typeof data["code"] === "string" && typeof data["cause"] === "string"
    ? (data as unknown as WalletLedgerErrorBody)
    : undefined;
}

/**
 * The ledger error code of a failed wallet request: `data.code`, or else, for a -32003 or a
 * -32603, the code in the message
 */
export function walletLedgerCode(error: CantonWalletRequestError): string | undefined {
  const fromData = error.ledgerCode();
  if (fromData !== undefined) return fromData;
  if (error.code !== WALLET_TRANSACTION_REJECTED_CODE && error.code !== WALLET_INTERNAL_ERROR_CODE)
    return undefined;
  return LEDGER_CODE_IN_MESSAGE.exec(error.walletMessage)?.[1];
}

/**
 * Classifies a failed prepareExecuteAndWait with an allowlist; each case not listed is unknown.
 * A -32003 or a -32603 settles the result only with a ledger code that refuses the command for
 * good. The wallet gateway sends -32003 for each ledger error that is not on its own short list
 * of unknown outcomes (REQUEST_TIME_OUT is not on it), and dapp-sdk sends -32003 for a failure
 * that carries no error at all.
 */
export function classifyWalletSubmitFailure(error: CantonWalletRequestError): WalletSubmitOutcome {
  const ledgerCode = walletLedgerCode(error);
  if (ledgerCode !== undefined && isInactiveContractLedgerCode(ledgerCode))
    return "inactiveContract";
  if (error.code === undefined) return "unknown";
  if (NOT_COMMITTED_WALLET_CODES.has(error.code)) return "notCommitted";
  if (
    (error.code === WALLET_INTERNAL_ERROR_CODE ||
      error.code === WALLET_TRANSACTION_REJECTED_CODE) &&
    ledgerCode !== undefined &&
    isDefiniteRefusalLedgerCode(ledgerCode)
  )
    return "notCommitted";
  return "unknown";
}
