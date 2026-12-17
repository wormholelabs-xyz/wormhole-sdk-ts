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
import { CantonLedgerClient, CantonWalletLedgerError, isDuplicateCommandError } from "./ledger.js";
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
  walletLedgerCode,
} from "./wallet.js";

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

function sleep(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

// A physical synchronizer id is the logical id plus "::<protocol>-<serial>".
const PHYSICAL_SYNCHRONIZER_SUFFIX = /::\d+-\d+$/;

function logicalSynchronizerId(synchronizerId: string): string {
  return synchronizerId.replace(PHYSICAL_SYNCHRONIZER_SUFFIX, "");
}

/**
 * The wallet refused the command because a contract of it was archived, replaced or locked, and
 * the signer could not rebuild it: the transaction has no rebuild function, or the attempts ran
 * out. The command did not commit. A freshly built transaction can succeed; it needs a new
 * approval. The cause is the CantonWalletLedgerError, or the CantonWalletRequestError when the
 * wallet error has no ledger code.
 */
export class CantonWalletInactiveContractError extends Error {
  constructor(
    readonly commandId: string,
    cause: unknown,
  ) {
    super(
      `Command ${commandId} did not commit: a contract of it is no longer active. ` +
        `Build the transaction again and send it for a new approval.`,
      { cause },
    );
    this.name = "CantonWalletInactiveContractError";
  }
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
  /**
   * Submissions of one transaction, rebuilds included (default SUBMIT_MAX_ATTEMPTS). Each one asks
   * the user for an approval. 1 turns the rebuild off.
   */
  maxAttempts?: number;
  /**
   * Milliseconds to wait before the first rebuild (default SUBMIT_REBUILD_DELAY_MS); the n-th
   * rebuild waits n times as long. 0 rebuilds at once.
   */
  rebuildDelayMs?: number;
  /** Called with each committed transaction, as the party reads it */
  onTransaction?: (transaction: JsTransaction) => void;
}

/**
 * Signer for the party of a CIP-0103 wallet. Each transaction goes to prepareExecuteAndWait; the
 * user approves it in the wallet. After execution the signer reads the transaction through the
 * wallet and checks its command id and synchronizer. A failed transaction stops the send.
 *
 * When the wallet reports an inactive or locked contract and the transaction has a rebuild
 * function, the signer waits, rebuilds it with fresh contract ids and sends it again under the
 * first command id, for a new approval, a bounded number of times (as CantonLocalSigner does).
 *
 * Errors:
 * - CantonWalletLedgerError (a CantonLedgerError): the ledger's verdict, forwarded by the wallet.
 *   A definite refusal (isDefiniteLedgerRejection when the wallet forwarded the ledger's error
 *   body) did not commit; a DUPLICATE_COMMAND (isDuplicateCommandError) says an earlier submission
 *   under this command id was accepted.
 * - CantonWalletInactiveContractError and CantonWalletRequestError: the command did not commit.
 * - CantonSubmitResultUnknownError: it may have committed or may still commit. A wallet request
 *   cannot be cancelled, so a late approval can commit after the timeout. To settle it, send the
 *   same envelope again under the same command id: the wallet gateway answers a duplicate of an
 *   accepted command with its update id.
 * - CantonWalletVerificationError: it committed.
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
    if (!Number.isInteger(this.maxAttempts) || this.maxAttempts < 1)
      throw new Error(`maxAttempts must be a positive integer, got ${this.maxAttempts}`);
    this.rebuildDelayMs = options.rebuildDelayMs ?? SUBMIT_REBUILD_DELAY_MS;
    if (!Number.isFinite(this.rebuildDelayMs) || this.rebuildDelayMs < 0)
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
    for (let attempt = 1; ; attempt++) {
      const { userId: _userId, ...walletParams } = envelope;
      let walletResult: unknown;
      try {
        walletResult = await requestFromWallet(
          this.walletProvider,
          "prepareExecuteAndWait",
          { ...walletParams, commandId },
          this.approvalTimeoutMs,
        );
      } catch (err) {
        if (!(err instanceof CantonWalletRequestError))
          throw new CantonSubmitResultUnknownError(commandId, err);
        const outcome = classifyWalletSubmitFailure(err);
        const ledgerCode = walletLedgerCode(err);
        const ledgerError =
          ledgerCode === undefined
            ? undefined
            : new CantonWalletLedgerError("POST", WALLET_SUBMIT_PATH, err, ledgerCode);
        if (outcome === "inactiveContract") {
          // A rebuild resolves the successor; the wait gives it time to reach the source of the
          // rebuild, so the attempts are not spent on the contract id that was just rejected.
          if (tx.rebuild && attempt < this.maxAttempts) {
            if (this.rebuildDelayMs > 0) await sleep(this.rebuildDelayMs * attempt);
            envelope = await tx.rebuild();
            this.checkEnvelopeForWallet(envelope);
            continue;
          }
          throw new CantonWalletInactiveContractError(commandId, ledgerError ?? err);
        }
        if (outcome === "notCommitted") throw ledgerError ?? err;
        // An earlier submission under this command id was accepted: the result is known.
        if (ledgerError !== undefined && isDuplicateCommandError(ledgerError)) throw ledgerError;
        throw new CantonSubmitResultUnknownError(commandId, ledgerError ?? err);
      }
      return await this.verifyExecuted(walletResult, commandId);
    }
  }

  /** The update id of an executed command, after a read of its transaction through the wallet */
  private async verifyExecuted(walletResult: unknown, commandId: string): Promise<TxHash> {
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
 * Connects the primary account of a CIP-0103 wallet. The account must be allocated and enabled,
 * and the party must be connected to the expected synchronizer exactly once. Use the ledger client
 * as the chain's rpc: platform.getChain("Canton", connection.ledger).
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
  const account = parseWalletAccount(
    await requestFromWallet(
      walletProvider,
      "getPrimaryAccount",
      undefined,
      ledgerOptions.bounds?.timeoutMs ?? LEDGER_REQUEST_TIMEOUT_MS,
    ),
  );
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
