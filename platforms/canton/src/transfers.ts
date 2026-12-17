// CIP-0056 transfers: the argument of TransferFactory_Transfer in the form that the registry API
// takes as `choiceArguments`.
import type { DamlJson } from "./codec.js";
import { encodeContractId, encodeDecimal, encodeParty, encodeText, encodeTime } from "./codec.js";
import type { ChoiceContextJson } from "./registry.js";
import type { CantonInstrumentId } from "./types.js";

const EMPTY_METADATA: DamlJson = { values: {} };

/** One transfer, as TransferFactory_Transfer takes it */
export interface TransferRequest {
  /** The instrument and its admin; the admin is the `expectedAdmin` of the choice */
  instrumentId: CantonInstrumentId;
  sender: string;
  receiver: string;
  /** Daml Decimal text */
  amount: string;
  /** Must be in the past at the ledger time of the transaction */
  requestedAt: Date;
  /** After `requestedAt` */
  executeBefore: Date;
  inputHoldingCids: readonly string[];
}

/**
 * The argument of TransferFactory_Transfer. Without `context`, `extraArgs` is empty: this is the
 * form that the registry API takes as `choiceArguments`. A command that only passes the context
 * of the registry to another choice (as the NTT manager does) uses this argument for the registry
 * request only.
 */
export function transferFactoryArgument(
  request: TransferRequest,
  context?: ChoiceContextJson,
): DamlJson {
  if (request.executeBefore.getTime() <= request.requestedAt.getTime())
    throw new Error("executeBefore must be after requestedAt");
  return {
    expectedAdmin: encodeParty(request.instrumentId.admin),
    transfer: {
      sender: encodeParty(request.sender),
      receiver: encodeParty(request.receiver),
      amount: encodeDecimal(request.amount),
      instrumentId: {
        admin: encodeParty(request.instrumentId.admin),
        id: encodeText(request.instrumentId.id),
      },
      requestedAt: encodeTime(request.requestedAt),
      executeBefore: encodeTime(request.executeBefore),
      inputHoldingCids: request.inputHoldingCids.map(encodeContractId),
      meta: EMPTY_METADATA,
    },
    extraArgs: {
      context: (context ?? { values: {} }) as unknown as DamlJson,
      meta: EMPTY_METADATA,
    },
  };
}
