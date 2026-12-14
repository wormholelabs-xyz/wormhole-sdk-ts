import { transferFactoryArgument } from "../../src/transfers.js";
import type { TransferRequest } from "../../src/transfers.js";
import {
  FEE_SANDBOX_INSTRUMENT_ADMIN,
  FEE_SANDBOX_PUBLISHER,
  FEE_SANDBOX_RECIPIENT,
} from "../fixtures/sandboxFee.js";

const cid = (n: number) => `00${n.toString(16).padStart(64, "0")}`;

describe("transferFactoryArgument", () => {
  const request: TransferRequest = {
    instrumentId: { admin: FEE_SANDBOX_INSTRUMENT_ADMIN, id: "TestCoin" },
    sender: FEE_SANDBOX_PUBLISHER,
    receiver: FEE_SANDBOX_RECIPIENT,
    amount: "1.5000000000",
    requestedAt: new Date("2026-12-14T10:00:00Z"),
    executeBefore: new Date("2026-12-14T10:10:00Z"),
    inputHoldingCids: [cid(1), cid(2)],
  };

  it("builds the argument of TransferFactory_Transfer with an empty context", () => {
    expect(transferFactoryArgument(request)).toEqual({
      expectedAdmin: FEE_SANDBOX_INSTRUMENT_ADMIN,
      transfer: {
        sender: FEE_SANDBOX_PUBLISHER,
        receiver: FEE_SANDBOX_RECIPIENT,
        amount: "1.5000000000",
        instrumentId: { admin: FEE_SANDBOX_INSTRUMENT_ADMIN, id: "TestCoin" },
        requestedAt: "2026-12-14T10:00:00.000Z",
        executeBefore: "2026-12-14T10:10:00.000Z",
        inputHoldingCids: [cid(1), cid(2)],
        meta: { values: {} },
      },
      extraArgs: { context: { values: {} }, meta: { values: {} } },
    });
  });

  it("puts the registry's context in extraArgs", () => {
    const context = { values: { "amulet-rules": { tag: "AV_ContractId", value: cid(3) } } };
    expect(transferFactoryArgument(request, context)).toMatchObject({
      extraArgs: { context, meta: { values: {} } },
    });
  });

  it("refuses a time window that is empty, and values that are not well-formed", () => {
    expect(() =>
      transferFactoryArgument({ ...request, executeBefore: request.requestedAt }),
    ).toThrow(/executeBefore must be after requestedAt/);
    expect(() => transferFactoryArgument({ ...request, amount: "1e3" })).toThrow(/Decimal/);
    expect(() => transferFactoryArgument({ ...request, inputHoldingCids: ["zz"] })).toThrow();
    expect(() => transferFactoryArgument({ ...request, receiver: "nobody" })).toThrow();
  });
});
