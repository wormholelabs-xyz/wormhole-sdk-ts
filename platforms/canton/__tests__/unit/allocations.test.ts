import {
  allocateArgument,
  decimalFromRaw,
  parseAllocations,
  readAllocations,
} from "../../src/allocations.js";
import type { AllocationRequest } from "../../src/allocations.js";
import { ALLOCATION_INTERFACE_ID } from "../../src/constants.js";
import {
  FEE_SANDBOX_ALLOCATION_ACTIVE_CONTRACTS,
  FEE_SANDBOX_INSTRUMENT_ADMIN,
  FEE_SANDBOX_PUBLISHER,
  FEE_SANDBOX_RECIPIENT,
} from "../fixtures/sandboxFee.js";
import { mockLedger } from "../mocks/ledger.js";

const cid = (n: number) => `00${n.toString(16).padStart(64, "0")}`;
const clone = <T>(value: T): any => JSON.parse(JSON.stringify(value));

describe("decimalFromRaw", () => {
  it("writes raw units as a Decimal with all fractional digits", () => {
    expect(decimalFromRaw(7n)).toBe("0.0000000007");
    expect(decimalFromRaw(12_345_678_901n)).toBe("1.2345678901");
    expect(decimalFromRaw(0n)).toBe("0.0000000000");
    expect(decimalFromRaw(150n, 2)).toBe("1.50");
    expect(decimalFromRaw(5n, 0)).toBe("5.0");
    expect(() => decimalFromRaw(-1n)).toThrow(/must not be negative/);
    expect(() => decimalFromRaw(1n, 11)).toThrow(/invalid decimals/);
  });
});

describe("allocateArgument", () => {
  const request: AllocationRequest = {
    instrumentId: { admin: FEE_SANDBOX_INSTRUMENT_ADMIN, id: "TestCoin" },
    sender: FEE_SANDBOX_PUBLISHER,
    receiver: FEE_SANDBOX_RECIPIENT,
    executor: FEE_SANDBOX_PUBLISHER,
    amount: "0.0000000007",
    reference: "wormhole-fee-1",
    transferLegId: "wormhole-fee",
    requestedAt: new Date("2026-12-11T17:00:00.000Z"),
    allocateBefore: new Date("2026-12-11T17:10:00.000Z"),
    settleBefore: new Date("2026-12-11T17:10:00.000Z"),
    inputHoldingCids: [cid(1), cid(2)],
  };

  it("builds the argument of AllocationFactory_Allocate", () => {
    const empty = { values: {} };
    const expected = {
      expectedAdmin: FEE_SANDBOX_INSTRUMENT_ADMIN,
      allocation: {
        settlement: {
          executor: FEE_SANDBOX_PUBLISHER,
          settlementRef: { id: "wormhole-fee-1", cid: null },
          requestedAt: "2026-12-11T17:00:00.000Z",
          allocateBefore: "2026-12-11T17:10:00.000Z",
          settleBefore: "2026-12-11T17:10:00.000Z",
          meta: empty,
        },
        transferLegId: "wormhole-fee",
        transferLeg: {
          sender: FEE_SANDBOX_PUBLISHER,
          receiver: FEE_SANDBOX_RECIPIENT,
          amount: "0.0000000007",
          instrumentId: { admin: FEE_SANDBOX_INSTRUMENT_ADMIN, id: "TestCoin" },
          meta: empty,
        },
      },
      requestedAt: "2026-12-11T17:00:00.000Z",
      inputHoldingCids: [cid(1), cid(2)],
      extraArgs: { context: empty, meta: empty },
    };
    expect(allocateArgument(request)).toEqual(expected);
    const context = { values: { rules: { tag: "AV_ContractId", value: cid(9) } } };
    expect(allocateArgument(request, context)).toEqual({
      ...expected,
      extraArgs: { context, meta: empty },
    });
  });

  it("refuses a settlement before the allocation deadline, and an empty reference", () => {
    expect(() =>
      allocateArgument({ ...request, settleBefore: new Date("2026-12-11T17:09:59.999Z") }),
    ).toThrow(/settleBefore must not be before allocateBefore/);
    expect(() => allocateArgument({ ...request, reference: "" })).toThrow(/must not be empty/);
    expect(() => allocateArgument({ ...request, amount: "seven" })).toThrow(/Decimal/);
    expect(() => allocateArgument({ ...request, sender: "nobody" })).toThrow(/party/i);
  });
});

describe("parseAllocations", () => {
  it("reads the recorded allocations of the publisher", () => {
    const allocations = parseAllocations(
      FEE_SANDBOX_ALLOCATION_ACTIVE_CONTRACTS,
      FEE_SANDBOX_PUBLISHER,
    );
    expect(allocations).toHaveLength(7);
    expect(allocations.map((allocation) => allocation.amount)).toEqual([
      "0.0000000000",
      "0.0000000001",
      "0.0000000006",
      "0.0000000007",
      "0.0000000008",
      "0.0000000007",
      "0.0000000007",
    ]);
    const last = allocations[6]!;
    expect(last).toMatchObject({
      executor: FEE_SANDBOX_PUBLISHER,
      sender: FEE_SANDBOX_PUBLISHER,
      receiver: FEE_SANDBOX_RECIPIENT,
      reference: "wormhole-fee",
      transferLegId: "fee",
      instrumentId: { admin: FEE_SANDBOX_INSTRUMENT_ADMIN, id: "TestCoin" },
    });
    expect(last.signatories).toEqual([FEE_SANDBOX_INSTRUMENT_ADMIN, FEE_SANDBOX_PUBLISHER].sort());
    expect(last.settleBefore.getTime() - last.allocateBefore.getTime()).toBeGreaterThan(3_500_000);
    expect(last.synchronizerId).toMatch(/^synchronizer-1::/);
  });

  it("skips an entry of another sender or without a complete view", () => {
    expect(
      parseAllocations(FEE_SANDBOX_ALLOCATION_ACTIVE_CONTRACTS, FEE_SANDBOX_RECIPIENT),
    ).toEqual([]);
    const entries = clone(FEE_SANDBOX_ALLOCATION_ACTIVE_CONTRACTS).slice(0, 3);
    entries[0].contractEntry.JsActiveContract.createdEvent.interfaceViews = [];
    delete entries[1].contractEntry.JsActiveContract.createdEvent.interfaceViews[0].viewValue
      .allocation.settlement.settleBefore;
    expect(parseAllocations(entries, FEE_SANDBOX_PUBLISHER)).toHaveLength(1);
    expect(() => parseAllocations({}, FEE_SANDBOX_PUBLISHER)).toThrow(/not an array/);
  });

  it("reads through the Allocation interface filter with its view", async () => {
    const { ledger, requests } = mockLedger({
      "/v2/state/ledger-end": [{ json: { offset: 9 } }],
      "/v2/state/active-contracts": [{ json: FEE_SANDBOX_ALLOCATION_ACTIVE_CONTRACTS }],
    });
    expect(await readAllocations(ledger, FEE_SANDBOX_PUBLISHER)).toHaveLength(7);
    const filter = (requests[1]!.body as any).eventFormat.filtersByParty[FEE_SANDBOX_PUBLISHER]
      .cumulative[0].identifierFilter.InterfaceFilter.value;
    expect(filter).toMatchObject({
      interfaceId: ALLOCATION_INTERFACE_ID,
      includeInterfaceView: true,
    });
  });
});
