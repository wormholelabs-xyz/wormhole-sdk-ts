import { jest } from "@jest/globals";
import { isSignAndSendSigner } from "@wormhole-foundation/sdk-connect";
import type { JsTransaction } from "../../src/ledger.js";
import {
  CantonLedgerClient,
  CantonLedgerError,
  CantonWalletLedgerError,
  isDefiniteLedgerRejection,
  isDuplicateCommandError,
} from "../../src/ledger.js";
import { CantonSubmitResultUnknownError } from "../../src/signer.js";
import type { CantonCommandEnvelope } from "../../src/unsignedTransaction.js";
import { CantonUnsignedTransaction, buildCommandEnvelope } from "../../src/unsignedTransaction.js";
import { CantonWalletRequestError } from "../../src/wallet.js";
import type { CantonWalletSignerOptions } from "../../src/walletSigner.js";
import {
  CantonWalletInactiveContractError,
  CantonWalletSigner,
  CantonWalletVerificationError,
  committedUpdateIdsOf,
  connectCantonWallet,
} from "../../src/walletSigner.js";
import {
  OTHER_PARTY,
  OTHER_SYNCHRONIZER,
  PARTY,
  SYNCHRONIZER,
  connectedSynchronizersResult,
  executedResult,
  mockWallet,
  updateByIdResult,
  walletAccount,
} from "../mocks/wallet.js";
import type { WalletReply } from "../mocks/wallet.js";

const PACKAGE_ID = "1c9e2ffadec1637c8f908688643948a71527a58c00a41964fb0ca650acfb0225";

function envelopeFor(
  coreStateNumber: number,
  options: { actAs?: string[]; synchronizerId?: string; userId?: string } = {},
): CantonCommandEnvelope {
  const coreStateId = `00${coreStateNumber.toString(16).padStart(64, "0")}`;
  const synchronizerId = options.synchronizerId ?? SYNCHRONIZER;
  return buildCommandEnvelope({
    command: {
      ExerciseCommand: {
        templateId: `${PACKAGE_ID}:Wormhole.Core.State:Emitter`,
        contractId: `00${"ee".repeat(32)}`,
        choice: "PublishMessage",
        choiceArgument: { coreStateCid: coreStateId },
      },
    },
    actAs: options.actAs ?? [PARTY],
    disclosedContracts: [
      {
        templateId: `${PACKAGE_ID}:Wormhole.Core.State:CoreState`,
        contractId: coreStateId,
        createdEventBlob: `blob-${coreStateNumber}`,
        synchronizerId,
      },
    ],
    synchronizerId,
    ...(options.userId ? { userId: options.userId } : {}),
  });
}

const unsigned = (envelope: CantonCommandEnvelope) =>
  new CantonUnsignedTransaction(envelope, "Testnet", "Canton", "publish");

function walletSigner(
  replies: Record<string, WalletReply[]>,
  options: Partial<CantonWalletSignerOptions> = {},
) {
  const { provider, requests } = mockWallet(replies);
  const ledger = new CantonLedgerClient({ walletProvider: provider, readAs: [PARTY] });
  const signer = new CantonWalletSigner("Canton", provider, ledger, PARTY, {
    expectedSynchronizerId: SYNCHRONIZER,
    ...options,
  });
  return { signer, requests };
}

const executed = (envelope: CantonCommandEnvelope, updateId: string) => ({
  prepareExecuteAndWait: { result: executedResult(envelope.commandId, updateId) },
  ledgerApi: { result: updateByIdResult(updateId, envelope.commandId) },
});

describe("CantonWalletSigner", () => {
  it("is a SignAndSendSigner for the wallet party", () => {
    const { signer } = walletSigner({});
    expect(isSignAndSendSigner(signer)).toBe(true);
    expect(signer.chain()).toBe("Canton");
    expect(signer.address()).toBe(PARTY);
  });

  it("sends the envelope without userId, verifies it and returns the update id", async () => {
    const envelope = envelopeFor(1, { userId: "app-user" });
    const seen: JsTransaction[] = [];
    const reply = executed(envelope, "update-1");
    const { signer, requests } = walletSigner(
      { prepareExecuteAndWait: [reply.prepareExecuteAndWait], ledgerApi: [reply.ledgerApi] },
      { onTransaction: (transaction) => seen.push(transaction) },
    );
    expect(await signer.signAndSend([unsigned(envelope)])).toEqual(["update-1"]);

    const { userId: _userId, ...sent } = envelope;
    expect(requests[0]).toEqual({ method: "prepareExecuteAndWait", params: sent });
    expect((requests[0]!.params as CantonCommandEnvelope).disclosedContracts).toHaveLength(1);
    expect(requests[1]).toMatchObject({
      method: "ledgerApi",
      params: { resource: "/v2/updates/update-by-id", body: { updateId: "update-1" } },
    });
    expect(seen.map((transaction) => transaction.updateId)).toEqual(["update-1"]);
  });

  it("sends each transaction in order, the next after the previous is verified", async () => {
    const allocation = envelopeFor(1);
    const publish = envelopeFor(2);
    const first = executed(allocation, "update-allocation");
    const second = executed(publish, "update-publish");
    const { signer, requests } = walletSigner({
      prepareExecuteAndWait: [first.prepareExecuteAndWait, second.prepareExecuteAndWait],
      ledgerApi: [first.ledgerApi, second.ledgerApi],
    });
    expect(await signer.signAndSend([unsigned(allocation), unsigned(publish)])).toEqual([
      "update-allocation",
      "update-publish",
    ]);
    expect(requests.map((request) => request.method)).toEqual([
      "prepareExecuteAndWait",
      "ledgerApi",
      "prepareExecuteAndWait",
      "ledgerApi",
    ]);
  });

  it("does not start the next transaction when one fails", async () => {
    const { signer, requests } = walletSigner({
      prepareExecuteAndWait: [{ rejection: { code: 4001, message: "User rejected" } }],
    });
    await expect(
      signer.signAndSend([unsigned(envelopeFor(1)), unsigned(envelopeFor(2))]),
    ).rejects.toBeInstanceOf(CantonWalletRequestError);
    expect(requests).toHaveLength(1);
  });

  it("keeps the update ids committed before a failure on the error", async () => {
    const allocation = envelopeFor(1);
    const first = executed(allocation, "update-allocation");
    const { signer } = walletSigner({
      prepareExecuteAndWait: [
        first.prepareExecuteAndWait,
        { rejection: { code: 4001, message: "User rejected" } },
      ],
      ledgerApi: [first.ledgerApi],
    });
    const error = await signer
      .signAndSend([unsigned(allocation), unsigned(envelopeFor(2))])
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(CantonWalletRequestError);
    expect(committedUpdateIdsOf(error)).toEqual(["update-allocation"]);

    const { signer: failingFirst } = walletSigner({
      prepareExecuteAndWait: [{ rejection: { code: 4001, message: "User rejected" } }],
    });
    const none = await failingFirst
      .signAndSend([unsigned(envelopeFor(1))])
      .catch((err: unknown) => err);
    expect(committedUpdateIdsOf(none)).toEqual([]);
    expect(committedUpdateIdsOf("not an object")).toEqual([]);
  });

  it("makes no wallet call for no transactions", async () => {
    const { signer, requests } = walletSigner({});
    expect(await signer.signAndSend([])).toEqual([]);
    expect(requests).toHaveLength(0);
  });

  it.each([
    ["another acting party", envelopeFor(1, { actAs: [OTHER_PARTY] }), /not as the wallet party/],
    ["two acting parties", envelopeFor(1, { actAs: [PARTY, OTHER_PARTY] }), /exactly one party/],
    [
      "another synchronizer",
      envelopeFor(1, { synchronizerId: OTHER_SYNCHRONIZER }),
      /synchronizer/,
    ],
  ])("refuses %s before a wallet call", async (_case, envelope, message) => {
    const { signer, requests } = walletSigner({});
    await expect(signer.signAndSend([unsigned(envelope)])).rejects.toThrow(message);
    expect(requests).toHaveLength(0);
  });

  it("accepts the physical form of the expected synchronizer", async () => {
    const envelope = envelopeFor(1, { synchronizerId: `${SYNCHRONIZER}::34-0` });
    const reply = executed(envelope, "update-1");
    const { signer } = walletSigner({
      prepareExecuteAndWait: [reply.prepareExecuteAndWait],
      ledgerApi: [reply.ledgerApi],
    });
    expect(await signer.signAndSend([unsigned(envelope)])).toEqual(["update-1"]);
  });

  it.each([
    [
      "an inactive contract at prepare",
      { code: -32603, message: "x", data: { code: "LOCAL_VERDICT_INACTIVE_CONTRACTS" } },
      CantonWalletInactiveContractError,
    ],
    [
      "an inactive contract at execute",
      { code: -32003, message: "CONTRACT_NOT_FOUND: gone" },
      CantonWalletInactiveContractError,
    ],
    [
      "an inactive contract at execute, as dapp-sdk reports it",
      {
        code: -32003,
        message:
          "Transaction with commandId c failed to execute: LOCAL_VERDICT_LOCKED_CONTRACTS: x",
      },
      CantonWalletInactiveContractError,
    ],
    ["a user rejection", { code: 4001, message: "User rejected" }, CantonWalletRequestError],
    [
      "a refusal of the wallet",
      { code: -32003, message: "DAML_FAILURE: x" },
      CantonWalletLedgerError,
    ],
    [
      "a definite refusal at prepare",
      { code: -32603, message: "x", data: { code: "DAML_FAILURE" } },
      CantonWalletLedgerError,
    ],
    ["an unsupported method", { code: 4200, message: "x" }, CantonWalletRequestError],
    [
      "a ledger timeout the wallet calls rejected",
      {
        code: -32003,
        message: "Transaction with commandId c failed to execute: REQUEST_TIME_OUT: x",
      },
      CantonSubmitResultUnknownError,
    ],
    [
      "a failure with no error",
      { code: -32003, message: "Transaction with commandId c failed to execute." },
      CantonSubmitResultUnknownError,
    ],
    ["a disconnected wallet", { code: 4900, message: "x" }, CantonSubmitResultUnknownError],
    [
      "a gateway that stopped waiting",
      { code: -32002, message: "x" },
      CantonSubmitResultUnknownError,
    ],
    ["a bare internal error", { code: -32603, message: "x" }, CantonSubmitResultUnknownError],
    ["a rejection that is not an Error", "socket closed", CantonSubmitResultUnknownError],
  ])("%s throws its error class", async (_case, rejection, errorClass) => {
    const envelope = envelopeFor(1);
    const { signer, requests } = walletSigner({ prepareExecuteAndWait: [{ rejection }] });
    const error = await signer.signAndSend([unsigned(envelope)]).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(errorClass);
    expect(requests).toHaveLength(1);
    if (error instanceof CantonSubmitResultUnknownError)
      expect(error.commandId).toBe(envelope.commandId);
  });

  it("passes on the ledger's refusal at prepare as the JSON Ledger API sends it", async () => {
    const ledgerBody = {
      code: "DAML_FAILURE",
      cause: "Interpretation error: replay",
      grpcCodeValue: 9,
      errorCategory: 7,
      context: { error_id: "replay" },
    };
    const { signer } = walletSigner({
      prepareExecuteAndWait: [
        { rejection: { code: -32603, message: ledgerBody.cause, data: ledgerBody } },
      ],
    });
    const error = await signer.signAndSend([unsigned(envelopeFor(1))]).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(CantonLedgerError);
    const ledgerError = error as CantonLedgerError;
    expect(ledgerError.status).toBe(400);
    expect(ledgerError.code).toBe("DAML_FAILURE");
    expect(JSON.parse(ledgerError.body)).toEqual(ledgerBody);
    expect(isDefiniteLedgerRejection(ledgerError)).toBe(true);
    expect(ledgerError.cause).toBeInstanceOf(CantonWalletRequestError);
  });

  it("passes on a duplicate of an accepted command", async () => {
    const ledgerBody = {
      code: "DUPLICATE_COMMAND",
      cause: "Command submission already exists.",
      grpcCodeValue: 6,
      context: { accepted: "true", changeId: "x" },
    };
    const { signer } = walletSigner({
      prepareExecuteAndWait: [{ rejection: { code: -32603, message: "x", data: ledgerBody } }],
    });
    const error = await signer.signAndSend([unsigned(envelopeFor(1))]).catch((err: unknown) => err);
    expect(isDuplicateCommandError(error)).toBe(true);
  });

  it("rebuilds after an inactive contract and sends under the first command id", async () => {
    const first = envelopeFor(1);
    const rebuilt = envelopeFor(2);
    const reply = executed(first, "update-1");
    const { signer, requests } = walletSigner(
      {
        prepareExecuteAndWait: [
          {
            rejection: {
              code: -32003,
              message: `Transaction with commandId ${first.commandId} failed to execute: LOCAL_VERDICT_LOCKED_CONTRACTS: x`,
            },
          },
          reply.prepareExecuteAndWait,
        ],
        ledgerApi: [reply.ledgerApi],
      },
      { rebuildDelayMs: 0 },
    );
    const rebuild = jest.fn(async () => rebuilt);
    const tx = new CantonUnsignedTransaction(first, "Testnet", "Canton", "publish", false, rebuild);
    expect(await signer.signAndSend([tx])).toEqual(["update-1"]);
    expect(rebuild).toHaveBeenCalledTimes(1);
    const sent = requests
      .filter((request) => request.method === "prepareExecuteAndWait")
      .map((request) => request.params as CantonCommandEnvelope);
    expect(sent).toHaveLength(2);
    expect(sent[1]!.commandId).toBe(first.commandId);
    expect(sent[1]!.disclosedContracts[0]!.createdEventBlob).toBe("blob-2");
  });

  it("stops rebuilding after maxAttempts", async () => {
    const inactive = {
      rejection: { code: -32603, message: "x", data: { code: "CONTRACT_NOT_FOUND", cause: "x" } },
    };
    const { signer, requests } = walletSigner(
      { prepareExecuteAndWait: [inactive, inactive] },
      { rebuildDelayMs: 0, maxAttempts: 2 },
    );
    const rebuild = jest.fn(async () => envelopeFor(2));
    const tx = new CantonUnsignedTransaction(
      envelopeFor(1),
      "Testnet",
      "Canton",
      "publish",
      false,
      rebuild,
    );
    const error = await signer.signAndSend([tx]).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(CantonWalletInactiveContractError);
    expect((error as Error).cause).toBeInstanceOf(CantonWalletLedgerError);
    expect(rebuild).toHaveBeenCalledTimes(1);
    expect(requests).toHaveLength(2);
  });

  it("is unknown for a malformed wallet result", async () => {
    const envelope = envelopeFor(1);
    const { signer } = walletSigner({
      prepareExecuteAndWait: [
        { result: { tx: { status: "executed", commandId: envelope.commandId } } },
      ],
    });
    const error = await signer.signAndSend([unsigned(envelope)]).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(CantonSubmitResultUnknownError);
    expect((error as Error).message).toMatch(/payload/);
  });

  it("is unknown when the wallet does not answer before the approval timeout", async () => {
    jest.useFakeTimers();
    try {
      const { signer } = walletSigner(
        { prepareExecuteAndWait: ["hang"] },
        { approvalTimeoutMs: 5000 },
      );
      const pending = signer.signAndSend([unsigned(envelopeFor(1))]);
      const assertion = expect(pending).rejects.toBeInstanceOf(CantonSubmitResultUnknownError);
      await jest.advanceTimersByTimeAsync(5001);
      await assertion;
    } finally {
      jest.useRealTimers();
    }
  });

  it.each([
    ["another command id", (id: string) => updateByIdResult("update-1", `${id}-other`)],
    ["another synchronizer", (id: string) => updateByIdResult("update-1", id, OTHER_SYNCHRONIZER)],
  ])("reports a committed transaction with %s", async (_case, readBack) => {
    const envelope = envelopeFor(1);
    const { signer } = walletSigner({
      prepareExecuteAndWait: [{ result: executedResult(envelope.commandId, "update-1") }],
      ledgerApi: [{ result: readBack(envelope.commandId) }],
    });
    const error = await signer.signAndSend([unsigned(envelope)]).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(CantonWalletVerificationError);
    expect((error as CantonWalletVerificationError).updateId).toBe("update-1");
  });

  it("reports a committed transaction whose read fails", async () => {
    const envelope = envelopeFor(1);
    const { signer } = walletSigner({
      prepareExecuteAndWait: [{ result: executedResult(envelope.commandId, "update-1") }],
      ledgerApi: [{ rejection: { code: -32603, message: "down" } }],
    });
    const error = await signer.signAndSend([unsigned(envelope)]).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(CantonWalletVerificationError);
    expect((error as CantonWalletVerificationError).updateId).toBe("update-1");
  });

  it.each([
    ["an approval timeout of zero", { approvalTimeoutMs: 0 }, /approvalTimeoutMs/],
    ["zero attempts", { maxAttempts: 0 }, /maxAttempts/],
    ["a negative rebuild delay", { rebuildDelayMs: -1 }, /rebuildDelayMs/],
    ["a bad party", { party: "alice" }, /party id/],
    [
      "an empty expected synchronizer",
      { expectedSynchronizerId: "" },
      /expectedSynchronizerId is empty/,
    ],
  ])("refuses %s at construction", (_case, override, message) => {
    const { provider } = mockWallet({});
    const ledger = new CantonLedgerClient({ walletProvider: provider });
    const { party, ...options } = {
      party: PARTY,
      expectedSynchronizerId: SYNCHRONIZER,
      ...override,
    } as { party: string; expectedSynchronizerId: string; approvalTimeoutMs?: number };
    expect(() => new CantonWalletSigner("Canton", provider, ledger, party, options)).toThrow(
      message,
    );
  });
});

describe("connectCantonWallet", () => {
  it("connects the primary account on the expected synchronizer", async () => {
    const { provider, requests } = mockWallet({
      getPrimaryAccount: [{ result: walletAccount() }],
      ledgerApi: [{ result: connectedSynchronizersResult(SYNCHRONIZER, OTHER_SYNCHRONIZER) }],
    });
    const connection = await connectCantonWallet(provider, {
      expectedSynchronizerId: SYNCHRONIZER,
    });
    expect(connection.party).toBe(PARTY);
    expect(connection.signer.address()).toBe(PARTY);
    expect(connection.ledger.readAs).toEqual([PARTY]);
    expect(requests[1]!.params).toEqual({
      requestMethod: "get",
      resource: "/v2/state/connected-synchronizers",
      query: { party: PARTY },
    });
  });

  it.each([
    ["a disabled account", [walletAccount({ disabled: true })], [SYNCHRONIZER], /disabled/],
    [
      "an initialized account",
      [walletAccount({ status: "initialized" })],
      [SYNCHRONIZER],
      /allocated/,
    ],
    ["a removed account", [walletAccount({ status: "removed" })], [SYNCHRONIZER], /allocated/],
    ["an unknown synchronizer", [walletAccount()], [OTHER_SYNCHRONIZER], /found 0/],
    ["no synchronizer", [walletAccount()], [], /found 0/],
    [
      "the synchronizer twice",
      [walletAccount()],
      [SYNCHRONIZER, `${SYNCHRONIZER}::34-0`],
      /found 2/,
    ],
  ])("refuses %s", async (_case, accounts, synchronizers, message) => {
    const { provider } = mockWallet({
      getPrimaryAccount: accounts.map((account) => ({ result: account })),
      ledgerApi: [{ result: connectedSynchronizersResult(...synchronizers) }],
    });
    await expect(
      connectCantonWallet(provider, { expectedSynchronizerId: SYNCHRONIZER }),
    ).rejects.toThrow(message);
  });
});
