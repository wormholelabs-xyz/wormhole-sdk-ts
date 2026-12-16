// Signing through a CIP-0103 wallet: the wallet prepares the command on its own validator, the
// user approves it, and the wallet signs and executes it.
import type {
  Network,
  SignAndSendSigner,
  TxHash,
  UnsignedTransaction,
} from "@wormhole-foundation/sdk-connect";
import { LEDGER_REQUEST_TIMEOUT_MS, WALLET_APPROVAL_TIMEOUT_MS } from "./constants.js";
import type { CantonLedgerClientSharedOptions, JsTransaction } from "./ledger.js";
import { CantonLedgerClient } from "./ledger.js";
import { CantonSubmitResultUnknownError } from "./signer.js";
import type { CantonChains } from "./types.js";
import { _platform, parseCantonPartyId } from "./types.js";
import type { CantonUnsignedTransaction } from "./unsignedTransaction.js";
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

/**
 * The wallet refused the command because a contract of it was archived, replaced or locked. The
 * command did not commit. A freshly built transaction can succeed; it needs a new approval.
 */
export class CantonWalletInactiveContractError extends Error {
  constructor(
    readonly commandId: string,
    cause: CantonWalletRequestError,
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
  /** Called with each committed transaction, as the party reads it */
  onTransaction?: (transaction: JsTransaction) => void;
}

/**
 * Signer for the party of a CIP-0103 wallet. Each transaction goes to prepareExecuteAndWait; the
 * user approves it in the wallet. After execution the signer reads the transaction through the
 * wallet and checks its command id and synchronizer. A failed transaction stops the send. On an
 * inactive contract the caller builds the transaction again, for a new approval.
 *
 * Errors: CantonWalletInactiveContractError and CantonWalletRequestError mean the command did not
 * commit. CantonSubmitResultUnknownError means it may have committed or may still commit; a wallet
 * request cannot be cancelled, so a late approval can commit after the timeout.
 * CantonWalletVerificationError means it committed.
 */
export class CantonWalletSigner<N extends Network, C extends CantonChains>
  implements SignAndSendSigner<N, C>
{
  private readonly expectedSynchronizerId: string;
  private readonly approvalTimeoutMs: number;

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
  }

  chain(): C {
    return this._chain;
  }

  address(): string {
    return this._party;
  }

  async signAndSend(txs: UnsignedTransaction<N, C>[]): Promise<TxHash[]> {
    const updateIds: TxHash[] = [];
    for (const tx of txs) updateIds.push(await this.sendOne(tx as CantonUnsignedTransaction<N, C>));
    return updateIds;
  }

  private checkEnvelopeForWallet(tx: CantonUnsignedTransaction<N, C>): void {
    const envelope = tx.transaction;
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
    this.checkEnvelopeForWallet(tx);
    const { userId: _userId, ...walletParams } = tx.transaction;
    const commandId = walletParams.commandId;

    let walletResult: unknown;
    try {
      walletResult = await requestFromWallet(
        this.walletProvider,
        "prepareExecuteAndWait",
        walletParams,
        this.approvalTimeoutMs,
      );
    } catch (err) {
      if (err instanceof CantonWalletRequestError) {
        const outcome = classifyWalletSubmitFailure(err);
        if (outcome === "inactiveContract")
          throw new CantonWalletInactiveContractError(commandId, err);
        if (outcome === "notCommitted") throw err;
      }
      throw new CantonSubmitResultUnknownError(commandId, err);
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
 * Connects the primary account of a CIP-0103 wallet. The account must be allocated and enabled,
 * and the party must be connected to the expected synchronizer exactly once. Use the ledger client
 * as the chain's rpc: platform.getChain("Canton", connection.ledger).
 */
export async function connectCantonWallet(
  walletProvider: CantonWalletProvider,
  options: ConnectCantonWalletOptions,
): Promise<CantonWalletConnection> {
  const { chain, expectedSynchronizerId, approvalTimeoutMs, onTransaction, ...ledgerOptions } =
    options;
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
      ...(onTransaction === undefined ? {} : { onTransaction }),
    },
  );
  return { party: account.partyId, ledger, signer };
}
