// Signing through a CIP-0103 wallet: the wallet prepares the command on its own validator, the
// user approves it, and the wallet signs and executes it.
import type {
  Network,
  SignAndSendSigner,
  TxHash,
  UnsignedTransaction,
} from "@wormhole-foundation/sdk-connect";
import {
  LEDGER_REQUEST_TIMEOUT_MS,
  SUBMIT_MAX_ATTEMPTS,
  SUBMIT_REBUILD_DELAY_MS,
  WALLET_APPROVAL_TIMEOUT_MS,
} from "./constants.js";
import type { CantonLedgerClientSharedOptions, JsTransaction } from "./ledger.js";
import {
  CantonLedgerClient,
  isDefiniteLedgerRejection,
  isDuplicateCommandError,
  isInactiveContractError,
  ledgerErrorOfWalletFailure,
} from "./ledger.js";
import { CantonSubmitResultUnknownError } from "./signer.js";
import type { CantonChains } from "./types.js";
import { _platform, parseCantonPartyId } from "./types.js";
import type { CantonCommandEnvelope, CantonUnsignedTransaction } from "./unsignedTransaction.js";
import { checkCommandEnvelope } from "./unsignedTransaction.js";
import type { CantonWalletProvider } from "./wallet.js";
import {
  CantonWalletRequestError,
  classifyWalletSubmitFailure,
  parseExecutedWalletTransaction,
  parseWalletAccount,
  requestFromWallet,
} from "./wallet.js";

// A physical synchronizer id is the logical id plus "::<protocol>-<serial>".
const PHYSICAL_SYNCHRONIZER_SUFFIX = /::\d+-\d+$/;

function logicalSynchronizerId(synchronizerId: string): string {
  return synchronizerId.replace(PHYSICAL_SYNCHRONIZER_SUFFIX, "");
}

function sleep(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

const WALLET_SUBMIT_PATH = "prepareExecuteAndWait (wallet)";

const committedBeforeFailure = new WeakMap<object, readonly TxHash[]>();

/**
 * The update ids that a CantonWalletSigner's signAndSend committed before `error` stopped it, in
 * order; empty when none committed or for an error it did not throw. A failed transaction itself
 * is not among them: a CantonWalletVerificationError carries its own updateId.
 */
export function committedUpdateIdsOf(error: unknown): readonly TxHash[] {
  if (typeof error !== "object" || error === null) return [];
  return committedBeforeFailure.get(error) ?? [];
}

/**
 * The error that a failed prepareExecuteAndWait leaves to its caller. A ledger error that the
 * wallet forwarded is a CantonWalletLedgerError: a definite refusal, a duplicate or an inactive
 * contract is rethrown as it is; any other ledger code leaves the result unknown. A wallet failure
 * without a ledger error is classified by classifyWalletSubmitFailure.
 */
export function walletSubmitError(commandId: string, err: unknown): Error {
  if (err instanceof CantonWalletRequestError) {
    const ledgerError = ledgerErrorOfWalletFailure("POST", WALLET_SUBMIT_PATH, err);
    if (ledgerError) {
      if (
        isDefiniteLedgerRejection(ledgerError) ||
        isDuplicateCommandError(ledgerError) ||
        isInactiveContractError(ledgerError)
      )
        return ledgerError;
      return new CantonSubmitResultUnknownError(commandId, ledgerError);
    }
    if (classifyWalletSubmitFailure(err) !== "unknown") return err;
  }
  return new CantonSubmitResultUnknownError(commandId, err);
}

/**
 * The wallet executed the command as update `updateId`, but the SDK could not confirm it as sent:
 * the read of the transaction failed, or it has another command id or synchronizer.
 */
export class CantonWalletVerificationError extends Error {
  constructor(
    readonly updateId: string,
    readonly commandId: string,
    reason: string,
    cause?: unknown,
  ) {
    super(`The wallet executed command ${commandId} as update ${updateId}, but ${reason}`, {
      cause,
    });
    this.name = "CantonWalletVerificationError";
  }
}

export interface CantonWalletSignerOptions {
  /** Logical id of the synchronizer of the network; each transaction must run on it */
  expectedSynchronizerId: string;
  /** Wait for the user's approval of one transaction (default WALLET_APPROVAL_TIMEOUT_MS) */
  approvalTimeoutMs?: number;
  /** Submissions of one transaction, rebuilds included (default SUBMIT_MAX_ATTEMPTS); each one is an approval */
  maxAttempts?: number;
  /** Milliseconds to wait before the first rebuild (default SUBMIT_REBUILD_DELAY_MS); the n-th waits n times as long */
  rebuildDelayMs?: number;
  /** Called with each committed transaction, as the party reads it */
  onTransaction?: (transaction: JsTransaction) => void;
}

/**
 * Signer for the party of a CIP-0103 wallet. Each transaction goes to prepareExecuteAndWait; the
 * user approves it in the wallet. When the ledger reports an inactive or locked contract and the
 * transaction has a rebuild function, the signer waits, rebuilds it and sends it again under the
 * first command id, a bounded number of times; each submission asks for a new approval. After
 * execution the signer reads the transaction through the wallet and checks its command id and
 * synchronizer. A failed transaction stops the send.
 *
 * Errors (see walletSubmitError): a CantonLedgerError or a CantonWalletRequestError means the
 * command did not commit. CantonSubmitResultUnknownError means it may have committed or may still
 * commit; a wallet request cannot be cancelled, so a late approval can commit after the timeout.
 * CantonWalletVerificationError means it committed.
 */
export class CantonWalletSigner<N extends Network, C extends CantonChains>
  implements SignAndSendSigner<N, C>
{
  private readonly expectedSynchronizerId: string;
  private readonly approvalTimeoutMs: number;
  private readonly maxAttempts: number;
  private readonly rebuildDelayMs: number;

  constructor(
    private readonly _chain: C,
    private readonly walletProvider: CantonWalletProvider,
    private readonly walletLedger: CantonLedgerClient,
    private readonly _party: string,
    private readonly options: CantonWalletSignerOptions,
  ) {
    parseCantonPartyId(_party);
    if (options.expectedSynchronizerId.length === 0)
      throw new Error("expectedSynchronizerId is empty");
    if (logicalSynchronizerId(options.expectedSynchronizerId) !== options.expectedSynchronizerId)
      throw new Error(
        `expectedSynchronizerId must be the logical synchronizer id, got ${options.expectedSynchronizerId}`,
      );
    this.expectedSynchronizerId = options.expectedSynchronizerId;
    this.approvalTimeoutMs = options.approvalTimeoutMs ?? WALLET_APPROVAL_TIMEOUT_MS;
    if (!Number.isSafeInteger(this.approvalTimeoutMs) || this.approvalTimeoutMs <= 0)
      throw new Error(
        `approvalTimeoutMs must be a positive integer, got ${this.approvalTimeoutMs}`,
      );
    this.maxAttempts = options.maxAttempts ?? SUBMIT_MAX_ATTEMPTS;
    if (!Number.isSafeInteger(this.maxAttempts) || this.maxAttempts < 1)
      throw new Error(`maxAttempts must be a positive integer, got ${this.maxAttempts}`);
    this.rebuildDelayMs = options.rebuildDelayMs ?? SUBMIT_REBUILD_DELAY_MS;
    if (!Number.isSafeInteger(this.rebuildDelayMs) || this.rebuildDelayMs < 0)
      throw new Error(`rebuildDelayMs must not be negative, got ${this.rebuildDelayMs}`);
  }

  chain(): C {
    return this._chain;
  }

  address(): string {
    return this._party;
  }

  /**
   * Sends the transactions in order. When one fails, the update ids of those committed before it
   * are on the error: committedUpdateIdsOf(error).
   */
  async signAndSend(txs: UnsignedTransaction<N, C>[]): Promise<TxHash[]> {
    const updateIds: TxHash[] = [];
    for (const tx of txs) {
      try {
        updateIds.push(await this.sendOne(tx as CantonUnsignedTransaction<N, C>));
      } catch (err) {
        if (updateIds.length > 0 && typeof err === "object" && err !== null)
          committedBeforeFailure.set(err, Object.freeze([...updateIds]));
        throw err;
      }
    }
    return updateIds;
  }

  private checkEnvelopeForWallet(envelope: CantonCommandEnvelope): void {
    checkCommandEnvelope(envelope);
    if (envelope.actAs.length !== 1)
      throw new Error(
        `The command acts as ${envelope.actAs.join(", ")}; a wallet acts as exactly one party, ${
          this._party
        }`,
      );
    if (envelope.actAs[0] !== this._party)
      throw new Error(
        `The command acts as ${envelope.actAs[0]}, not as the wallet party ${this._party}`,
      );
    if (logicalSynchronizerId(envelope.synchronizerId) !== this.expectedSynchronizerId)
      throw new Error(
        `The command is for synchronizer ${envelope.synchronizerId}, not ${this.expectedSynchronizerId}`,
      );
  }

  private async sendOne(tx: CantonUnsignedTransaction<N, C>): Promise<TxHash> {
    let envelope = tx.transaction;
    this.checkEnvelopeForWallet(envelope);
    const commandId = envelope.commandId;

    let walletResult: unknown;
    for (let attempt = 1; ; attempt++) {
      const { userId: _userId, ...walletParams } = envelope;
      try {
        walletResult = await requestFromWallet(
          this.walletProvider,
          "prepareExecuteAndWait",
          { ...walletParams, commandId },
          this.approvalTimeoutMs,
        );
        break;
      } catch (err) {
        const error = walletSubmitError(commandId, err);
        const rebuildable =
          !(error instanceof CantonSubmitResultUnknownError) &&
          isInactiveContractError(error) &&
          tx.rebuild !== undefined &&
          attempt < this.maxAttempts;
        if (!rebuildable) throw error;
        if (this.rebuildDelayMs > 0) await sleep(this.rebuildDelayMs * attempt);
        envelope = await tx.rebuild!();
        this.checkEnvelopeForWallet(envelope);
      }
    }

    let updateId: string;
    try {
      updateId = parseExecutedWalletTransaction(walletResult, commandId);
    } catch (err) {
      throw new CantonSubmitResultUnknownError(commandId, err);
    }

    let transaction: JsTransaction;
    try {
      transaction = await this.walletLedger.transactionById(updateId, [this._party]);
    } catch (err) {
      throw new CantonWalletVerificationError(updateId, commandId, "its read failed", err);
    }
    if (transaction.commandId !== commandId)
      throw new CantonWalletVerificationError(
        updateId,
        commandId,
        `the transaction has command id ${String(transaction.commandId)}`,
      );
    if (
      transaction.synchronizerId === undefined ||
      logicalSynchronizerId(transaction.synchronizerId) !== this.expectedSynchronizerId
    )
      throw new CantonWalletVerificationError(
        updateId,
        commandId,
        `the transaction ran on synchronizer ${String(transaction.synchronizerId)}, not ${
          this.expectedSynchronizerId
        }`,
      );
    this.options.onTransaction?.(transaction);
    return updateId;
  }
}

export interface ConnectCantonWalletOptions
  extends CantonWalletSignerOptions,
    Omit<CantonLedgerClientSharedOptions, "readAs"> {
  chain?: CantonChains;
}

/** A connected wallet: its party, a read-only ledger client as that party, and its signer */
export interface CantonWalletConnection {
  party: string;
  ledger: CantonLedgerClient;
  signer: CantonWalletSigner<Network, CantonChains>;
}

/**
 * Connects the primary account of a CIP-0103 wallet (the first account when none is primary). The
 * account must be allocated and enabled, and the party must be connected to the expected
 * synchronizer exactly once. With @canton-network/dapp-sdk, pass dappSdk.getConnectedProvider()
 * after dappSdk.connect(). Use the ledger client as the chain's rpc:
 * platform.getChain("Canton", connection.ledger).
 */
export async function connectCantonWallet(
  walletProvider: CantonWalletProvider,
  options: ConnectCantonWalletOptions,
): Promise<CantonWalletConnection> {
  const {
    chain,
    expectedSynchronizerId,
    approvalTimeoutMs,
    maxAttempts,
    rebuildDelayMs,
    onTransaction,
    ...ledgerOptions
  } = options;
  const listed = await requestFromWallet(
    walletProvider,
    "listAccounts",
    undefined,
    ledgerOptions.bounds?.timeoutMs ?? LEDGER_REQUEST_TIMEOUT_MS,
  );
  if (!Array.isArray(listed)) throw new Error("The wallet's listAccounts answer is not a list");
  const accounts = listed.map((entry) => parseWalletAccount(entry));
  const account = accounts.find(({ primary }) => primary) ?? accounts[0];
  if (!account) throw new Error("The wallet has no account");
  if (account.disabled) throw new Error(`The wallet account ${account.partyId} is disabled`);
  if (account.status !== "allocated")
    throw new Error(
      `The wallet account ${account.partyId} has status ${account.status}, not allocated`,
    );

  const ledger = new CantonLedgerClient({
    ...ledgerOptions,
    walletProvider,
    readAs: [account.partyId],
  });
  const synchronizers = await ledger.connectedSynchronizers(account.partyId);
  const matches = synchronizers.filter(
    ({ synchronizerId }) => logicalSynchronizerId(synchronizerId) === expectedSynchronizerId,
  ).length;
  if (matches !== 1)
    throw new Error(
      `The wallet party ${account.partyId} is connected to ${
        synchronizers.map(({ synchronizerId }) => synchronizerId).join(", ") || "no synchronizer"
      }; expected ${expectedSynchronizerId} exactly once, found ${matches}`,
    );

  const signer = new CantonWalletSigner<Network, CantonChains>(
    chain ?? _platform,
    walletProvider,
    ledger,
    account.partyId,
    {
      expectedSynchronizerId,
      ...(approvalTimeoutMs === undefined ? {} : { approvalTimeoutMs }),
      ...(maxAttempts === undefined ? {} : { maxAttempts }),
      ...(rebuildDelayMs === undefined ? {} : { rebuildDelayMs }),
      ...(onTransaction === undefined ? {} : { onTransaction }),
    },
  );
  return { party: account.partyId, ledger, signer };
}
