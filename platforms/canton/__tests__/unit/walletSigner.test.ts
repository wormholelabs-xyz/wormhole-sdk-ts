import { jest } from "@jest/globals";
import { isSignAndSendSigner } from "@wormhole-foundation/sdk-connect";
import type { JsTransaction } from "../../src/ledger.js";
import { CantonLedgerClient } from "../../src/ledger.js";
import { CantonSubmitResultUnknownError } from "../../src/signer.js";
import type { CantonCommandEnvelope } from "../../src/unsignedTransaction.js";
import { CantonUnsignedTransaction, buildCommandEnvelope } from "../../src/unsignedTransaction.js";
import { CantonWalletRequestError } from "../../src/wallet.js";
import {
  CantonWalletInactiveContractError,
  CantonWalletSigner,
  CantonWalletVerificationError,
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
  options: { approvalTimeoutMs?: number; onTransaction?: (t: JsTransaction) => void } = {},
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
    ["a user rejection", { code: 4001, message: "User rejected" }, CantonWalletRequestError],
    [
      "a refusal of the wallet",
      { code: -32003, message: "DAML_FAILURE: x" },
      CantonWalletRequestError,
    ],
    [
      "a definite refusal at prepare",
      { code: -32603, message: "x", data: { code: "DAML_FAILURE" } },
      CantonWalletRequestError,
    ],
    ["an unsupported method", { code: 4200, message: "x" }, CantonWalletRequestError],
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
