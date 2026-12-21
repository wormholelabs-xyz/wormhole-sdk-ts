import { CantonLedgerError } from "../../src/ledger.js";
import { CantonPlatform } from "../../src/platform.js";
import type { CantonSignedTransaction } from "../../src/signedTransaction.js";
import { parseCantonSignedTransaction } from "../../src/signedTransaction.js";
import { mockLedger } from "../mocks/ledger.js";

const PARTY = `alice::1220${"ab".repeat(32)}`;
const OTHER = `bob::1220${"cd".repeat(32)}`;
const EXECUTE = "/v2/interactive-submission/executeAndWaitForTransaction";

function signedTransaction(overrides: Record<string, unknown> = {}): CantonSignedTransaction {
  return {
    preparedTransaction: "CgQIARAC",
    hashingSchemeVersion: "HASHING_SCHEME_VERSION_V2",
    partySignatures: [
      {
        party: PARTY,
        signatures: [
          {
            format: "SIGNATURE_FORMAT_CONCAT",
            signature: "c2lnbmF0dXJl",
            signedBy: `1220${"ab".repeat(32)}`,
            signingAlgorithmSpec: "SIGNING_ALGORITHM_SPEC_ED25519",
          },
        ],
      },
    ],
    submissionId: "submission-1",
    ...overrides,
  } as CantonSignedTransaction;
}

const committed = (updateId: string) => ({ json: { transaction: { updateId, events: [] } } });

describe("parseCantonSignedTransaction", () => {
  it("accepts a signed transaction with each deduplication form", () => {
    expect(parseCantonSignedTransaction(signedTransaction())).toEqual(signedTransaction());
    for (const deduplicationPeriod of [
      { DeduplicationDuration: { value: { seconds: 600, nanos: 0 } } },
      { DeduplicationOffset: { value: 12 } },
      { Empty: {} },
    ])
      expect(
        parseCantonSignedTransaction(signedTransaction({ deduplicationPeriod }))
          .deduplicationPeriod,
      ).toEqual(deduplicationPeriod);
  });

  const signature = signedTransaction().partySignatures[0]!.signatures[0]!;
  it.each([
    ["not an object", "stx"],
    ["an empty prepared transaction", signedTransaction({ preparedTransaction: "" })],
    [
      "a prepared transaction that is not base64",
      signedTransaction({ preparedTransaction: "a b" }),
    ],
    [
      "an unspecified hashing scheme",
      signedTransaction({ hashingSchemeVersion: "HASHING_SCHEME_VERSION_UNSPECIFIED" }),
    ],
    ["no party signatures", signedTransaction({ partySignatures: [] })],
    [
      "a party twice",
      signedTransaction({
        partySignatures: [
          { party: PARTY, signatures: [signature] },
          { party: PARTY, signatures: [signature] },
        ],
      }),
    ],
    [
      "a bad party",
      signedTransaction({ partySignatures: [{ party: "alice", signatures: [signature] }] }),
    ],
    [
      "a party without signatures",
      signedTransaction({ partySignatures: [{ party: PARTY, signatures: [] }] }),
    ],
    [
      "an empty signature",
      signedTransaction({
        partySignatures: [{ party: PARTY, signatures: [{ ...signature, signature: "" }] }],
      }),
    ],
    [
      "a signature without signedBy",
      signedTransaction({
        partySignatures: [{ party: PARTY, signatures: [{ ...signature, signedBy: "" }] }],
      }),
    ],
    ["an empty submission id", signedTransaction({ submissionId: "" })],
    ["a submission id with a bad character", signedTransaction({ submissionId: "a!b" })],
    ["a submission id longer than 255", signedTransaction({ submissionId: "a".repeat(256) })],
    ["an empty user id", signedTransaction({ userId: "" })],
    [
      "a negative deduplication duration",
      signedTransaction({
        deduplicationPeriod: { DeduplicationDuration: { value: { seconds: -1, nanos: 0 } } },
      }),
    ],
    [
      "nanos of one second",
      signedTransaction({
        deduplicationPeriod: {
          DeduplicationDuration: { value: { seconds: 0, nanos: 1_000_000_000 } },
        },
      }),
    ],
    [
      "two deduplication forms",
      signedTransaction({ deduplicationPeriod: { Empty: {}, DeduplicationOffset: { value: 1 } } }),
    ],
  ])("refuses %s", (_case, value) => {
    expect(() => parseCantonSignedTransaction(value)).toThrow();
  });
});

describe("CantonPlatform.sendWait", () => {
  it("executes each signed transaction in order and returns the update ids", async () => {
    const { ledger, requests } = mockLedger({ [EXECUTE]: [committed("u1"), committed("u2")] });
    const second = signedTransaction({
      submissionId: "submission-2",
      partySignatures: [{ ...signedTransaction().partySignatures[0]!, party: OTHER }],
      userId: "app-user",
      deduplicationPeriod: { DeduplicationOffset: { value: 4 } },
    });
    expect(await CantonPlatform.sendWait("Canton", ledger, [signedTransaction(), second])).toEqual([
      "u1",
      "u2",
    ]);
    expect(requests).toHaveLength(2);
    const firstBody = requests[0]!.body as Record<string, any>;
    expect(firstBody["preparedTransaction"]).toBe("CgQIARAC");
    expect(firstBody["partySignatures"]).toEqual({
      signatures: signedTransaction().partySignatures,
    });
    expect(firstBody["submissionId"]).toBe("submission-1");
    expect(firstBody["hashingSchemeVersion"]).toBe("HASHING_SCHEME_VERSION_V2");
    expect(Object.keys(firstBody["transactionFormat"]["eventFormat"]["filtersByParty"])).toEqual([
      PARTY,
    ]);
    expect(firstBody).not.toHaveProperty("userId");
    const secondBody = requests[1]!.body as Record<string, any>;
    expect(secondBody["userId"]).toBe("app-user");
    expect(secondBody["deduplicationPeriod"]).toEqual({ DeduplicationOffset: { value: 4 } });
  });

  it("sends nothing for no transactions", async () => {
    const { ledger, requests } = mockLedger({});
    expect(await CantonPlatform.sendWait("Canton", ledger, [])).toEqual([]);
    expect(requests).toHaveLength(0);
  });

  it("checks every signed transaction before it sends the first", async () => {
    const { ledger, requests } = mockLedger({ [EXECUTE]: [committed("u1")] });
    await expect(
      CantonPlatform.sendWait("Canton", ledger, [signedTransaction(), { preparedTransaction: "" }]),
    ).rejects.toThrow(/preparedTransaction/);
    expect(requests).toHaveLength(0);
  });

  it("stops at a refusal and rethrows the ledger error", async () => {
    const { ledger, requests } = mockLedger({
      [EXECUTE]: [{ status: 400, json: { code: "INVALID_ARGUMENT", cause: "bad signature" } }],
    });
    const error = await CantonPlatform.sendWait("Canton", ledger, [
      signedTransaction(),
      signedTransaction({ submissionId: "submission-2" }),
    ]).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(CantonLedgerError);
    expect((error as CantonLedgerError).code).toBe("INVALID_ARGUMENT");
    expect(requests).toHaveLength(1);
  });
});
