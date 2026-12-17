import { jest } from "@jest/globals";
import { readHoldings } from "../../src/holdings.js";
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
  const ledger = new CantonLedgerClient({ walletProvider: provider });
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
    expect((cause as CantonWalletLedgerError).status).toBe(0);
    expect((cause as Error).message).toMatch(/through the wallet/);
    expect((cause as Error).message).not.toMatch(/HTTP/);
    expect((cause as Error).cause).toBeInstanceOf(CantonWalletRequestError);
  });

  it("gives a forwarded ledger error the HTTP status and body of the JSON Ledger API", async () => {
    const data = { code: "NOT_FOUND", cause: "no such update", grpcCodeValue: 5, context: {} };
    const { ledger } = walletLedger([{ rejection: { code: -32603, message: "x", data } }]);
    const error = await ledger.transactionById("update-1", [PARTY]).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(CantonWalletLedgerError);
    expect((error as CantonWalletLedgerError).status).toBe(404);
    expect(JSON.parse((error as CantonWalletLedgerError).body)).toEqual(data);
  });

  it("reads an answer that an older wallet wraps as text in response", async () => {
    const { ledger } = walletLedger([{ result: { response: JSON.stringify({ offset: 42 }) } }]);
    expect(await ledger.ledgerEnd()).toBe(42);
  });

  it("refuses a wrapped answer longer than the size cap, or not JSON", async () => {
    const { provider } = mockWallet({
      ledgerApi: [{ result: { response: `{"offset":1,"pad":"${"x".repeat(200)}"}` } }],
    });
    const capped = new CantonLedgerClient({
      walletProvider: provider,
      bounds: { timeoutMs: 1000, maxBytes: 100 },
    });
    await expect(capped.ledgerEnd()).rejects.toThrow(/100/);
    const { ledger } = walletLedger([{ result: { response: "<html>" } }]);
    await expect(ledger.ledgerEnd()).rejects.toThrow(/not JSON/);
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
