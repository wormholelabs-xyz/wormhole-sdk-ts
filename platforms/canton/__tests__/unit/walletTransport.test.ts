import { jest } from "@jest/globals";
import { readHoldings } from "../../src/holdings.js";
import type { WalletLedgerClientOptions } from "../../src/ledger.js";
import {
  CantonLedgerClient,
  CantonWalletLedgerError,
  LIST_LIMIT_ERROR_CODE,
  isListLimitError,
} from "../../src/ledger.js";
import { CantonWalletRequestError } from "../../src/wallet.js";
import {
  PARTY,
  SYNCHRONIZER,
  connectedSynchronizersResult,
  mockWallet,
  updateByIdResult,
} from "../mocks/wallet.js";
import type { WalletReply } from "../mocks/wallet.js";

function walletLedger(replies: WalletReply[]) {
  const { provider, requests } = mockWallet({ ledgerApi: replies });
  const ledger = new CantonLedgerClient({ walletProvider: provider, readAs: [PARTY] });
  return { ledger, requests };
}

describe("wallet ledger transport", () => {
  it("maps each read route to ledgerApi", async () => {
    const { ledger, requests } = walletLedger([
      { result: { offset: 42 } },
      { result: connectedSynchronizersResult(SYNCHRONIZER) },
      { result: updateByIdResult("update-1", "command-1") },
      { result: [] },
    ]);
    expect(await ledger.ledgerEnd()).toBe(42);
    expect(await ledger.connectedSynchronizers(PARTY)).toEqual([
      {
        synchronizerAlias: "global",
        synchronizerId: SYNCHRONIZER,
        permission: "PARTICIPANT_PERMISSION_SUBMISSION",
      },
    ]);
    const transaction = await ledger.transactionById("update-1", [PARTY]);
    expect(transaction.commandId).toBe("command-1");
    await ledger.activeContracts(
      PARTY,
      { kind: "templates", templateIds: ["#p:M:T"] },
      {
        activeAtOffset: 42,
      },
    );

    expect(requests.map((request) => request.method)).toEqual([
      "ledgerApi",
      "ledgerApi",
      "ledgerApi",
      "ledgerApi",
    ]);
    const params = requests.map((request) => request.params as Record<string, unknown>);
    expect(params[0]).toEqual({ requestMethod: "get", resource: "/v2/state/ledger-end" });
    expect(params[1]).toEqual({
      requestMethod: "get",
      resource: "/v2/state/connected-synchronizers",
      query: { party: PARTY },
    });
    expect(params[2]).toMatchObject({
      requestMethod: "post",
      resource: "/v2/updates/update-by-id",
      body: { updateId: "update-1" },
    });
    expect(params[3]).toMatchObject({
      requestMethod: "post",
      resource: "/v2/state/active-contracts",
      body: { activeAtOffset: 42 },
    });
  });

  it("sends connected-synchronizers without a party with no query", async () => {
    const { ledger, requests } = walletLedger([
      { result: connectedSynchronizersResult(SYNCHRONIZER) },
    ]);
    await ledger.connectedSynchronizers();
    expect(requests[0]!.params).toEqual({
      requestMethod: "get",
      resource: "/v2/state/connected-synchronizers",
    });
  });

  it.each([
    ["a submission", "POST", "/v2/commands/submit-and-wait-for-transaction"],
    ["an interactive prepare", "POST", "/v2/interactive-submission/prepare"],
    ["an execute", "POST", "/v2/interactive-submission/executeAndWaitForTransaction"],
    ["a read route with the wrong method", "POST", "/v2/state/ledger-end"],
    ["an unknown route", "GET", "/v2/parties"],
  ] as const)("refuses %s before a wallet call", async (_case, method, path) => {
    const { ledger, requests } = walletLedger([{ result: {} }]);
    await expect(ledger.request(method, path, {})).rejects.toThrow(/wallet/);
    expect(requests).toHaveLength(0);
  });

  it("refuses a submit through the client before a wallet call", async () => {
    const { ledger, requests } = walletLedger([{ result: {} }]);
    await expect(ledger.submitAndWaitForTransaction({ actAs: [PARTY] })).rejects.toThrow(
      /submit-and-wait-for-transaction/,
    );
    expect(requests).toHaveLength(0);
  });

  it("refuses a response longer than the size cap", async () => {
    const { provider } = mockWallet({
      ledgerApi: [{ result: { offset: 1, pad: "x".repeat(200) } }],
    });
    const ledger = new CantonLedgerClient({
      walletProvider: provider,
      readAs: [PARTY],
      bounds: { timeoutMs: 1000, maxBytes: 100 },
    });
    await expect(ledger.ledgerEnd()).rejects.toThrow(/100/);
  });

  it("fails when the wallet does not answer in time", async () => {
    jest.useFakeTimers();
    try {
      const { provider } = mockWallet({ ledgerApi: ["hang"] });
      const ledger = new CantonLedgerClient({
        walletProvider: provider,
        readAs: [PARTY],
        bounds: { timeoutMs: 1000, maxBytes: 1000 },
      });
      const pending = ledger.ledgerEnd();
      const assertion = expect(pending).rejects.toThrow(/1000 ms/);
      await jest.advanceTimersByTimeAsync(1001);
      await assertion;
    } finally {
      jest.useRealTimers();
    }
  });

  it("keeps the ledger code of a wallet error", async () => {
    const rejection = {
      code: -32603,
      message: "Internal error",
      data: { code: LIST_LIMIT_ERROR_CODE, cause: "too many" },
    };
    const { ledger } = walletLedger([{ result: { offset: 3 } }, { rejection }]);
    const error = await readHoldings(ledger, PARTY).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toMatch(/merge them/);
    const cause = (error as Error).cause;
    expect(cause).toBeInstanceOf(CantonWalletLedgerError);
    expect(isListLimitError(cause)).toBe(true);
    // No gRPC code: the status of an unknown code.
    expect((cause as CantonWalletLedgerError).status).toBe(500);
    expect((cause as Error).message).toMatch(/through the wallet failed: JSON_API_MAXIMUM/);
    expect((cause as Error).cause).toBeInstanceOf(CantonWalletRequestError);
  });

  it("answers a ledger error as the JSON Ledger API would, with the status of its gRPC code", async () => {
    // Wallet Gateway 1.14.0 for an update id the party cannot see (bridge-monorepo #1349).
    const body = {
      code: "UPDATE_NOT_FOUND",
      cause: "Update not found, or not visible.",
      context: {},
      grpcCodeValue: 5,
    };
    const { ledger } = walletLedger([
      { rejection: Object.assign(new Error(body.cause), { code: -32603, data: body }) },
    ]);
    const error = (await ledger
      .transactionById("update-9", [PARTY])
      .catch((err: unknown) => err)) as CantonWalletLedgerError;
    expect(error).toBeInstanceOf(CantonWalletLedgerError);
    expect(error.status).toBe(404);
    expect(error.code).toBe("UPDATE_NOT_FOUND");
    expect(JSON.parse(error.body)).toEqual(body);
  });

  it.each([
    ["a JSON-RPC error without data", { code: -32603, message: "down" }],
    ["data without a ledger cause", { code: -32603, message: "x", data: { code: "X" } }],
  ])("throws %s as the wallet's own error", async (_case, rejection) => {
    const { ledger } = walletLedger([{ rejection }]);
    const error = await ledger.ledgerEnd().catch((err: unknown) => err);
    expect(error).toBeInstanceOf(CantonWalletRequestError);
    expect(error).not.toBeInstanceOf(CantonWalletLedgerError);
  });

  it("unwraps a response that an older wallet returns as text", async () => {
    const { ledger } = walletLedger([{ result: { response: '{"offset":7}' } }]);
    expect(await ledger.ledgerEnd()).toBe(7);
    const broken = walletLedger([{ result: { response: "not json" } }]);
    await expect(broken.ledger.ledgerEnd()).rejects.toThrow(/not JSON/);
  });

  it.each([
    ["no readAs", {}],
    ["an empty readAs", { readAs: [] }],
  ])("refuses %s: a wallet reads as its own party only", (_case, extra) => {
    const { provider } = mockWallet({});
    expect(
      () =>
        new CantonLedgerClient({
          walletProvider: provider,
          ...extra,
        } as unknown as WalletLedgerClientOptions),
    ).toThrow(/readAs/);
  });

  it("has no JSON Ledger API URL, and a spread of it does not read one", () => {
    const { ledger } = walletLedger([]);
    expect(() => ledger.baseUrl).toThrow(/wallet-backed/);
    expect(Object.keys(ledger)).not.toContain("baseUrl");
    expect(() => ({ ...ledger })).not.toThrow();
  });

  it("keeps baseUrl an own property of an HTTP client", () => {
    const ledger = new CantonLedgerClient({ baseUrl: "https://participant.test/api" });
    expect(Object.keys(ledger)).toContain("baseUrl");
    expect({ ...ledger }.baseUrl.href).toBe("https://participant.test/api/");
  });
});
