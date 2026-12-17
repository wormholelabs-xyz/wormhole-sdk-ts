import {
  CantonWalletRequestError,
  classifyWalletSubmitFailure,
  parseExecutedWalletTransaction,
  parseWalletAccount,
  walletLedgerCode,
} from "../../src/wallet.js";
import { PARTY, executedResult, walletAccount } from "../mocks/wallet.js";

describe("parseWalletAccount", () => {
  it("parses an account; an absent disabled reads as false", () => {
    expect(parseWalletAccount(walletAccount())).toEqual({
      partyId: PARTY,
      networkId: "canton:testnet",
      primary: true,
      status: "allocated",
      disabled: false,
    });
    expect(parseWalletAccount(walletAccount({ disabled: true })).disabled).toBe(true);
  });

  it.each([
    ["a bad party id", walletAccount({ partyId: "alice" }), /party id/],
    ["an unknown status", walletAccount({ status: "active" }), /status/],
    ["no networkId", walletAccount({ networkId: undefined }), /networkId/],
    ["a primary that is not a boolean", walletAccount({ primary: "yes" }), /primary/],
    ["a disabled that is not a boolean", walletAccount({ disabled: 1 }), /disabled/],
    ["not an object", "alice", /account/],
    ["null", null, /account/],
  ])("refuses %s", (_case, account, message) => {
    expect(() => parseWalletAccount(account)).toThrow(message);
  });
});

describe("parseExecutedWalletTransaction", () => {
  it("returns the update id and accepts extra fields", () => {
    const result = executedResult("command-1", "update-9");
    expect(parseExecutedWalletTransaction(result, "command-1")).toBe("update-9");
    const withExtraFields = {
      tx: { ...result.tx, id: "gateway-id", preparedTransaction: "AAAA" },
      extra: true,
    };
    expect(parseExecutedWalletTransaction(withExtraFields, "command-1")).toBe("update-9");
  });

  it.each([
    ["no tx", {}, /tx/],
    ["no payload", { tx: { status: "executed", commandId: "command-1" } }, /payload/],
    [
      "an empty update id",
      { tx: { status: "executed", commandId: "command-1", payload: { updateId: "" } } },
      /updateId/,
    ],
    [
      "an update id that is a number",
      { tx: { status: "executed", commandId: "command-1", payload: { updateId: 5 } } },
      /updateId/,
    ],
    [
      "status failed",
      { tx: { status: "failed", commandId: "command-1", payload: { updateId: "u" } } },
      /status/,
    ],
    ["another command id", executedResult("command-2"), /command-2/],
    ["null", null, /tx/],
  ])("refuses %s", (_case, result, message) => {
    expect(() => parseExecutedWalletTransaction(result, "command-1")).toThrow(message);
  });
});

describe("CantonWalletRequestError", () => {
  it.each([
    [
      "a JSON-RPC error object",
      { code: 4001, message: "User rejected", data: { why: 1 } },
      4001,
      { why: 1 },
      /User rejected/,
    ],
    [
      "an Error with a code",
      Object.assign(new Error("Internal"), { code: -32603, data: { code: "DAML_FAILURE" } }),
      -32603,
      { code: "DAML_FAILURE" },
      /Internal/,
    ],
    ["an Error without a code", new Error("network down"), undefined, undefined, /network down/],
    ["a string", "broken", undefined, undefined, /broken/],
    ["a code that is not an integer", { code: "4001", message: "m" }, undefined, undefined, /m/],
  ])("is built from %s", (_case, rejection, code, data, message) => {
    const error = new CantonWalletRequestError("prepareExecuteAndWait", rejection);
    expect(error.method).toBe("prepareExecuteAndWait");
    expect(error.code).toBe(code);
    expect(error.data).toEqual(data);
    expect(error.message).toMatch(message);
    expect(error.message).toMatch(/prepareExecuteAndWait/);
    expect(error.cause).toBe(rejection);
  });
});

describe("classifyWalletSubmitFailure", () => {
  const failure = (rejection: unknown) =>
    classifyWalletSubmitFailure(new CantonWalletRequestError("prepareExecuteAndWait", rejection));

  it.each([
    [
      "an inactive contract at prepare",
      { code: -32603, message: "x", data: { code: "LOCAL_VERDICT_INACTIVE_CONTRACTS" } },
      "inactiveContract",
    ],
    [
      "a contract not found at prepare",
      { code: -32603, message: "x", data: { code: "CONTRACT_NOT_FOUND" } },
      "inactiveContract",
    ],
    [
      "an inactive contract at execute",
      { code: -32003, message: "LOCAL_VERDICT_LOCKED_CONTRACTS: locked" },
      "inactiveContract",
    ],
    [
      "an inactive contract at execute, as dapp-sdk reports it",
      {
        code: -32003,
        message:
          "Transaction with commandId c-1 failed to execute: LOCAL_VERDICT_LOCKED_CONTRACTS: locked",
      },
      "inactiveContract",
    ],
    [
      "an inactive contract at execute, as Wallet Gateway 1.14.0 and dapp-sdk 1.10.0 sent it",
      {
        code: -32003,
        message:
          "Transaction with commandId ntt-private-send-a7424de38ad37c2c9920ad448c6797032011f607090ce2eb400c221e2e82259d failed to execute: LOCAL_VERDICT_INACTIVE_CONTRACTS: Rejected transaction is referring to inactive contracts ",
      },
      "inactiveContract",
    ],
    ["a user rejection", { code: 4001, message: "User rejected" }, "notCommitted"],
    ["a refusal of the wallet", { code: -32003, message: "DAML_FAILURE: boom" }, "notCommitted"],
    [
      "a refusal of the wallet, as dapp-sdk reports it",
      {
        code: -32003,
        message: "Transaction with commandId c-1 failed to execute: DAML_AUTHORIZATION_ERROR: no",
      },
      "notCommitted",
    ],
    [
      "a definite refusal at prepare",
      { code: -32603, message: "x", data: { code: "DAML_AUTHORIZATION_ERROR" } },
      "notCommitted",
    ],
    ["an invalid request", { code: -32600, message: "x" }, "notCommitted"],
    ["an unknown method", { code: -32601, message: "x" }, "notCommitted"],
    ["invalid params", { code: -32602, message: "x" }, "notCommitted"],
    ["an unauthorized request", { code: 4100, message: "x" }, "notCommitted"],
    ["an unsupported method", { code: 4200, message: "x" }, "notCommitted"],
    ["a disconnected wallet", { code: 4900, message: "x" }, "unknown"],
    ["a wallet on another chain", { code: 4901, message: "x" }, "unknown"],
    [
      "a ledger timeout the wallet calls rejected",
      {
        code: -32003,
        message: "Transaction with commandId c-1 failed to execute: REQUEST_TIME_OUT: timed out",
      },
      "unknown",
    ],
    [
      "a duplicate the wallet calls rejected",
      {
        code: -32003,
        message: "Transaction with commandId c-1 failed to execute: DUPLICATE_COMMAND: exists",
      },
      "unknown",
    ],
    [
      "a failure with no error",
      { code: -32003, message: "Transaction with commandId c-1 failed to execute." },
      "unknown",
    ],
    [
      "a signing provider failure",
      { code: -32003, message: "Signing provider returned status: rejected" },
      "unknown",
    ],
    ["a gateway that stopped waiting", { code: -32002, message: "timeout" }, "unknown"],
    ["a bare internal error", { code: -32603, message: "outcome unknown" }, "unknown"],
    [
      "an internal error with an unlisted ledger code",
      { code: -32603, message: "x", data: { code: "SUBMISSION_ALREADY_IN_FLIGHT" } },
      "unknown",
    ],
    ["an unlisted code", { code: 5000, message: "x" }, "unknown"],
    ["no code", new Error("socket closed"), "unknown"],
  ])("%s is %s", (_case, rejection, outcome) => {
    expect(failure(rejection)).toBe(outcome);
  });
});

describe("walletLedgerCode", () => {
  const codeOf = (rejection: unknown) =>
    walletLedgerCode(new CantonWalletRequestError("prepareExecuteAndWait", rejection));

  it.each([
    ["data.code", { code: -32603, message: "x", data: { code: "DAML_FAILURE" } }, "DAML_FAILURE"],
    ["a -32003 message", { code: -32003, message: "CONTRACT_NOT_FOUND: x" }, "CONTRACT_NOT_FOUND"],
    [
      "the first code of a wrapped message",
      { code: -32003, message: "Transaction with commandId X failed to execute: A_B: C_D: e" },
      "A_B",
    ],
    ["a -32003 message without a code", { code: -32003, message: "rejected" }, undefined],
    ["a message of another JSON-RPC code", { code: 4001, message: "DAML_FAILURE: x" }, undefined],
  ])("reads %s", (_case, rejection, code) => {
    expect(codeOf(rejection)).toBe(code);
  });
});
