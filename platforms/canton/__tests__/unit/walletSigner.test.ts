import { jest } from "@jest/globals";
import { isSignAndSendSigner } from "@wormhole-foundation/sdk-connect";
import type { JsTransaction } from "../../src/ledger.js";
import {
  CantonLedgerClient,
  CantonLedgerError,
  isDefiniteLedgerRejection,
  isInactiveContractError,
} from "../../src/ledger.js";
import { CantonSubmitResultUnknownError } from "../../src/signer.js";
import type { CantonCommandEnvelope } from "../../src/unsignedTransaction.js";
import { CantonUnsignedTransaction, buildCommandEnvelope } from "../../src/unsignedTransaction.js";
import { CantonWalletRequestError } from "../../src/wallet.js";
import {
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
  options: {
    approvalTimeoutMs?: number;
    maxAttempts?: number;
    onTransaction?: (t: JsTransaction) => void;
  } = {},
) {
  const { provider, requests } = mockWallet(replies);
  const ledger = new CantonLedgerClient({ walletProvider: provider, readAs: [PARTY] });
  const signer = new CantonWalletSigner("Canton", provider, ledger, PARTY, {
    expectedSynchronizerId: SYNCHRONIZER,
    rebuildDelayMs: 0,
    ...options,
  });
  return { signer, requests };
}

const executed = (envelope: CantonCommandEnvelope, updateId: string) => ({
  prepareExecuteAndWait: { result: executedResult(envelope.commandId, updateId) },
  ledgerApi: { result: updateByIdResult(updateId, envelope.commandId) },
});

// The JSON-RPC errors of Wallet Gateway 1.14.0 (bridge-monorepo #1349, canton.test.ts): a ledger
// error comes as -32603 with the JsCantonError in `data`.
const CONTRACT_NOT_FOUND_BODY = {
  code: "CONTRACT_NOT_FOUND",
  cause: "Contract could not be found with id 00cd",
  context: { category: "11" },
  errorCategory: 11,
  grpcCodeValue: 5,
};
const DIGEST_CONSUMED_BODY = {
  code: "DAML_FAILURE",
  cause: "Interpretation error: Error: User failure: digest already consumed",
  context: { participant: "'app-user'" },
  errorCategory: 9,
  grpcCodeValue: 9,
};
const gatewayRejection = (body: { cause: string }) =>
  Object.assign(new Error(body.cause), { code: -32603, data: body });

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
      "an inactive contract, no rebuild",
      gatewayRejection(CONTRACT_NOT_FOUND_BODY),
      CantonLedgerError,
    ],
    ["the redeem of a consumed VAA", gatewayRejection(DIGEST_CONSUMED_BODY), CantonLedgerError],
    [
      "a ledger code that leaves the result open",
      gatewayRejection({
        code: "SUBMISSION_ALREADY_IN_FLIGHT",
        cause: "in flight",
        grpcCodeValue: 6,
      } as never),
      CantonSubmitResultUnknownError,
    ],
    [
      "an inactive contract at execute, no ledger body",
      { code: -32003, message: "CONTRACT_NOT_FOUND: gone" },
      CantonWalletRequestError,
    ],
    ["a user rejection", { code: 4001, message: "User rejected" }, CantonWalletRequestError],
    [
      "a refusal of the wallet",
      { code: -32003, message: "DAML_FAILURE: x" },
      CantonWalletRequestError,
    ],
    [
      "a ledger code without the ledger body",
      { code: -32603, message: "x", data: { code: "DAML_FAILURE" } },
      CantonWalletRequestError,
    ],
    ["an unsupported method", { code: 4200, message: "x" }, CantonWalletRequestError],
    [
      "a refusal at execute, as dapp-sdk reports it",
      {
        code: -32003,
        message: "Transaction with commandId c failed to execute: DAML_AUTHORIZATION_ERROR: x",
      },
      CantonWalletRequestError,
    ],
    [
      "an inactive contract at execute, as dapp-sdk reports it, no rebuild",
      {
        code: -32003,
        message:
          "Transaction with commandId c failed to execute: LOCAL_VERDICT_INACTIVE_CONTRACTS: x",
      },
      CantonWalletRequestError,
    ],
    [
      "a ledger timeout the wallet calls rejected",
      {
        code: -32003,
        message: "Transaction with commandId c failed to execute: REQUEST_TIME_OUT: x",
      },
      CantonSubmitResultUnknownError,
    ],
    [
      "a duplicate the wallet calls rejected, without the ledger body",
      {
        code: -32003,
        message: "Transaction with commandId c failed to execute: DUPLICATE_COMMAND: exists",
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

  it("throws the redeem of a consumed VAA as the ledger's definite refusal", async () => {
    const rejection = gatewayRejection(DIGEST_CONSUMED_BODY);
    const { signer } = walletSigner({ prepareExecuteAndWait: [{ rejection }] });
    const error = (await signer
      .signAndSend([unsigned(envelopeFor(1))])
      .catch((err: unknown) => err)) as CantonLedgerError;
    expect(error.code).toBe("DAML_FAILURE");
    expect(error.status).toBe(400);
    expect(JSON.parse(error.body)).toEqual(DIGEST_CONSUMED_BODY);
    expect(isDefiniteLedgerRejection(error)).toBe(true);
    expect((error.cause as CantonWalletRequestError).cause).toBe(rejection);
  });

  it("rebuilds after an inactive contract and sends it again under the first command id", async () => {
    const first = envelopeFor(1);
    const rebuilt = envelopeFor(2);
    const { signer, requests } = walletSigner({
      prepareExecuteAndWait: [
        { rejection: gatewayRejection(CONTRACT_NOT_FOUND_BODY) },
        { result: executedResult(first.commandId, "update-2") },
      ],
      ledgerApi: [{ result: updateByIdResult("update-2", first.commandId) }],
    });
    let rebuilds = 0;
    const tx = new CantonUnsignedTransaction(
      first,
      "Testnet",
      "Canton",
      "publish",
      false,
      async () => {
        rebuilds++;
        return rebuilt;
      },
    );
    expect(await signer.signAndSend([tx])).toEqual(["update-2"]);
    expect(rebuilds).toBe(1);
    const submits = requests.filter((request) => request.method === "prepareExecuteAndWait");
    expect(submits).toHaveLength(2);
    const { userId: _userId, ...rebuiltParams } = rebuilt;
    expect(submits[1]!.params).toEqual({ ...rebuiltParams, commandId: first.commandId });
  });

  it("rebuilds after an inactive contract that the wallet reports without the ledger body", async () => {
    const first = envelopeFor(1);
    const { signer } = walletSigner({
      prepareExecuteAndWait: [
        { rejection: { code: -32003, message: "LOCAL_VERDICT_LOCKED_CONTRACTS: locked" } },
        { result: executedResult(first.commandId, "update-3") },
      ],
      ledgerApi: [{ result: updateByIdResult("update-3", first.commandId) }],
    });
    const tx = new CantonUnsignedTransaction(
      first,
      "Testnet",
      "Canton",
      "publish",
      false,
      async () => envelopeFor(3),
    );
    expect(await signer.signAndSend([tx])).toEqual(["update-3"]);
  });

  it("gives up after the maximum number of attempts with the ledger error", async () => {
    const rejection = { rejection: gatewayRejection(CONTRACT_NOT_FOUND_BODY) };
    const { signer, requests } = walletSigner(
      { prepareExecuteAndWait: [rejection, rejection, rejection] },
      { maxAttempts: 3 },
    );
    let rebuilds = 0;
    const tx = new CantonUnsignedTransaction(
      envelopeFor(1),
      "Testnet",
      "Canton",
      "publish",
      false,
      async () => {
        rebuilds++;
        return envelopeFor(1);
      },
    );
    const error = await signer.signAndSend([tx]).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(CantonLedgerError);
    expect(isInactiveContractError(error)).toBe(true);
    expect(requests).toHaveLength(3);
    expect(rebuilds).toBe(2);
  });

  it("refuses a rebuilt envelope for another party before it is sent", async () => {
    const { signer, requests } = walletSigner({
      prepareExecuteAndWait: [{ rejection: gatewayRejection(CONTRACT_NOT_FOUND_BODY) }],
    });
    const tx = new CantonUnsignedTransaction(
      envelopeFor(1),
      "Testnet",
      "Canton",
      "publish",
      false,
      async () => envelopeFor(2, { actAs: [OTHER_PARTY] }),
    );
    await expect(signer.signAndSend([tx])).rejects.toThrow(/not as the wallet party/);
    expect(requests).toHaveLength(1);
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
    const ledger = new CantonLedgerClient({ walletProvider: provider, readAs: [PARTY] });
    const { party, ...options } = {
      party: PARTY,
      expectedSynchronizerId: SYNCHRONIZER,
      ...override,
    } as {
      party: string;
      expectedSynchronizerId: string;
      approvalTimeoutMs?: number;
      maxAttempts?: number;
      rebuildDelayMs?: number;
    };
    expect(() => new CantonWalletSigner("Canton", provider, ledger, party, options)).toThrow(
      message,
    );
  });
});

describe("connectCantonWallet", () => {
  it("connects the primary account on the expected synchronizer", async () => {
    const { provider, requests } = mockWallet({
      listAccounts: [
        {
          result: [walletAccount({ primary: false, partyId: OTHER_PARTY }), walletAccount()],
        },
      ],
      ledgerApi: [{ result: connectedSynchronizersResult(SYNCHRONIZER, OTHER_SYNCHRONIZER) }],
    });
    const connection = await connectCantonWallet(provider, {
      expectedSynchronizerId: SYNCHRONIZER,
    });
    expect(connection.party).toBe(PARTY);
    expect(connection.signer.address()).toBe(PARTY);
    expect(connection.ledger.readAs).toEqual([PARTY]);
    expect(requests[0]!.method).toBe("listAccounts");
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
    ["no account", [], [SYNCHRONIZER], /no account/],
  ])("refuses %s", async (_case, accounts, synchronizers, message) => {
    const { provider } = mockWallet({
      listAccounts: [{ result: accounts }],
      ledgerApi: [{ result: connectedSynchronizersResult(...synchronizers) }],
    });
    await expect(
      connectCantonWallet(provider, { expectedSynchronizerId: SYNCHRONIZER }),
    ).rejects.toThrow(message);
  });

  it("takes the first account when none is primary", async () => {
    const { provider } = mockWallet({
      listAccounts: [{ result: [walletAccount({ primary: false })] }],
      ledgerApi: [{ result: connectedSynchronizersResult(SYNCHRONIZER) }],
    });
    const connection = await connectCantonWallet(provider, {
      expectedSynchronizerId: SYNCHRONIZER,
    });
    expect(connection.party).toBe(PARTY);
  });

  it("refuses a listAccounts answer that is not a list", async () => {
    const { provider } = mockWallet({ listAccounts: [{ result: walletAccount() }] });
    await expect(
      connectCantonWallet(provider, { expectedSynchronizerId: SYNCHRONIZER }),
    ).rejects.toThrow(/not a list/);
  });
});
