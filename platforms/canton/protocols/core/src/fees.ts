// Fees of the core, paid with a CIP-0056 allocation of the payer: the commands that create and
// withdraw the allocation, and the lookup of an allocation that a core choice accepts. The
// functions take the fee terms as an argument, so the core client and other clients of the core
// (NTT) share them. The caller reads the terms from an anchored CoreState blob.
import type {
  AllocationRequest,
  CantonAllocation,
  CantonCommand,
  CantonCommandEnvelope,
  CantonInstrumentId,
  CantonLedgerClient,
  CantonTokenRegistry,
  DamlJson,
  DisclosedContractRef,
  RegistryChoiceContext,
} from "@wormhole-foundation/sdk-canton";
import {
  ALLOCATION_CHOICES,
  ALLOCATION_FACTORY_INTERFACE_ID,
  ALLOCATION_INTERFACE_ID,
  DAML_DECIMAL_SCALE,
  TokenRegistryError,
  allocateArgument,
  buildCommandEnvelope,
  checkRegistryDisclosures,
  checkRegistryFactory,
  decimalFromRaw,
  holdingAmountRaw,
  readAllocations,
  readHoldings,
  sameInstrument,
  selectInputHoldings,
  uniqueCommandId,
} from "@wormhole-foundation/sdk-canton";
import type { CantonFeeAllocation } from "./coreContracts.js";
import { ExtraArgs } from "./coreContracts.js";

/** Time from the request until a fee allocation expires, when the caller names none */
export const FEE_ALLOCATION_VALID_MS = 10 * 60 * 1000;
/**
 * A fee allocation is requested this long before the local clock. The registry requires a request
 * time in the past at the ledger time of the transaction, and the two clocks can differ.
 */
export const FEE_ALLOCATION_REQUESTED_AT_MARGIN_MS = 60 * 1000;
/**
 * How long findFeeAllocation waits for the registry to serve the context of an allocation. A
 * registry service serves it only after it has read the allocation from the ledger.
 */
export const FEE_CONTEXT_WAIT_MS = 30_000;
/** Wait between two requests for the context of an allocation that the registry does not know yet */
export const FEE_CONTEXT_POLL_MS = 2_000;
/** Prefix of the settlement reference of a fee allocation that this client creates */
export const FEE_ALLOCATION_REFERENCE_PREFIX = "wormhole-fee-";
/** Transfer leg id of a fee allocation that this client creates */
export const FEE_ALLOCATION_TRANSFER_LEG_ID = "wormhole-fee";

/** The terms of one fee of the core */
export interface CoreFeeTerms {
  /** The fee in 10^-10 units of the fee instrument; above zero */
  fee: bigint;
  /** CoreState.feeInstrument */
  feeInstrument: CantonInstrumentId;
  /** CoreState.feeRecipient */
  feeRecipient: string;
  /** The guardianGovernance party of the core: it cannot pay a fee */
  guardianGovernance: string;
  /** The synchronizer of the CoreState; the allocation and the registry's contracts must be on it */
  synchronizerId: string;
}

/** What one fee allocation request fixes; a rebuild keeps it */
export interface FeeAllocationPlan {
  /** Id of the settlement reference */
  reference: string;
  requestedAt: Date;
  /** allocateBefore and settleBefore of the allocation */
  expiresAt: Date;
}

/** Which allocation findFeeAllocation selects */
export interface FeeAllocationQuery {
  /** Only an allocation with this settlement reference id */
  reference?: string;
  /** The time that decides whether an allocation has expired; default: the local clock */
  now?: Date;
  /**
   * Milliseconds to wait for the registry to serve the context of the allocation (default
   * FEE_CONTEXT_WAIT_MS); 0 asks once.
   */
  contextWaitMs?: number;
}

function sleep(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function rawAmountOrUndefined(amountDecimal: string): bigint | undefined {
  try {
    return holdingAmountRaw(amountDecimal, DAML_DECIMAL_SCALE);
  } catch {
    return undefined;
  }
}

/** Throws when a contract is on another synchronizer than `synchronizerId` */
export function checkContractsAreOnSynchronizer(
  contracts: readonly DisclosedContractRef[],
  synchronizerId: string,
  what: string,
  anchor: string,
): void {
  for (const contract of contracts)
    if (contract.synchronizerId !== synchronizerId)
      throw new Error(
        `${what} ${contract.contractId} is on synchronizer ${contract.synchronizerId}, the ${anchor} on ${synchronizerId}`,
      );
}

function checkFeeTerms(payer: string, terms: CoreFeeTerms): void {
  if (terms.fee <= 0n)
    throw new Error(
      `No fee is due (${terms.fee}); the core refuses a fee allocation when the fee is zero`,
    );
  if (payer === terms.guardianGovernance)
    throw new Error(
      `The payer ${payer} is guardianGovernance; the core refuses guardianGovernance as a fee payer`,
    );
}

/** The reference and the times of a new fee allocation, from the local clock */
export function planFeeAllocation(
  options: { reference?: string; validForMs?: number } = {},
): FeeAllocationPlan {
  const validForMs = options.validForMs ?? FEE_ALLOCATION_VALID_MS;
  if (!Number.isFinite(validForMs) || validForMs <= 0)
    throw new Error(`validForMs must be positive, got ${validForMs}`);
  const now = Date.now();
  return {
    reference:
      options.reference ?? `${FEE_ALLOCATION_REFERENCE_PREFIX}${uniqueCommandId().slice(-32)}`,
    requestedAt: new Date(now - FEE_ALLOCATION_REQUESTED_AT_MARGIN_MS),
    expiresAt: new Date(now + validForMs),
  };
}

/**
 * The command that creates the payer's allocation of a fee: AllocationFactory_Allocate on the
 * factory of the fee instrument's registry, funded by the payer's largest unlocked holdings. The
 * factory's code runs with the payer's authority, so the registry's factory must be disclosed and
 * signed by the admin of the fee instrument (checkRegistryFactory).
 */
export async function allocateFeeEnvelope(
  ledger: CantonLedgerClient,
  registry: CantonTokenRegistry,
  payer: string,
  terms: CoreFeeTerms,
  plan: FeeAllocationPlan,
  commandId?: string,
): Promise<CantonCommandEnvelope> {
  checkFeeTerms(payer, terms);
  const holdings = await readHoldings(ledger, payer);
  const request: AllocationRequest = {
    instrumentId: terms.feeInstrument,
    sender: payer,
    receiver: terms.feeRecipient,
    executor: payer,
    amount: decimalFromRaw(terms.fee, DAML_DECIMAL_SCALE),
    reference: plan.reference,
    transferLegId: FEE_ALLOCATION_TRANSFER_LEG_ID,
    requestedAt: plan.requestedAt,
    allocateBefore: plan.expiresAt,
    settleBefore: plan.expiresAt,
    inputHoldingCids: selectInputHoldings(
      holdings,
      terms.feeInstrument,
      terms.fee,
      DAML_DECIMAL_SCALE,
    ),
  };
  const factory = await registry.allocationFactory(allocateArgument(request));
  checkRegistryFactory(factory, terms.feeInstrument.admin);
  const disclosed = factory.choiceContext.disclosedContracts;
  checkContractsAreOnSynchronizer(
    disclosed,
    terms.synchronizerId,
    "Registry contract",
    "CoreState",
  );
  const command: CantonCommand = {
    ExerciseCommand: {
      templateId: ALLOCATION_FACTORY_INTERFACE_ID,
      contractId: factory.factoryId,
      choice: ALLOCATION_CHOICES.Allocate,
      choiceArgument: allocateArgument(request, factory.choiceContext.choiceContextData),
    },
  };
  return buildCommandEnvelope({
    command,
    actAs: [payer],
    disclosedContracts: disclosed,
    synchronizerId: terms.synchronizerId,
    ...(commandId !== undefined ? { commandId } : {}),
  });
}

/**
 * The payer's active allocations that a core choice accepts for the fee, the one that expires
 * first at the head. Such an allocation pays exactly the fee (the core takes the whole leg), in
 * the fee instrument, to the fee recipient; the payer executes it; the instrument admin signs it;
 * it is on the synchronizer of the CoreState and has not expired.
 */
export async function usableFeeAllocations(
  ledger: CantonLedgerClient,
  payer: string,
  terms: CoreFeeTerms,
  query: FeeAllocationQuery = {},
): Promise<CantonAllocation[]> {
  checkFeeTerms(payer, terms);
  const now = (query.now ?? new Date()).getTime();
  const allocations = await readAllocations(ledger, payer);
  return allocations
    .filter(
      (allocation) =>
        allocation.receiver === terms.feeRecipient &&
        sameInstrument(allocation.instrumentId, terms.feeInstrument) &&
        allocation.executor === payer &&
        rawAmountOrUndefined(allocation.amount) === terms.fee &&
        allocation.signatories.includes(terms.feeInstrument.admin) &&
        allocation.synchronizerId === terms.synchronizerId &&
        allocation.settleBefore.getTime() > now &&
        (query.reference === undefined || allocation.reference === query.reference),
    )
    .sort((left, right) =>
      left.settleBefore.getTime() !== right.settleBefore.getTime()
        ? left.settleBefore.getTime() - right.settleBefore.getTime()
        : left.contractId < right.contractId
        ? -1
        : left.contractId > right.contractId
        ? 1
        : 0,
    );
}

/** The context of Allocation_ExecuteTransfer; waits while the registry does not know the allocation */
async function executeTransferContext(
  registry: CantonTokenRegistry,
  allocationContractId: string,
  waitMs: number,
): Promise<RegistryChoiceContext> {
  const deadline = Date.now() + waitMs;
  for (;;) {
    try {
      return await registry.allocationExecuteTransferContext(allocationContractId);
    } catch (err) {
      const notKnownYet = err instanceof TokenRegistryError && err.status === 404;
      if (!notKnownYet || Date.now() + FEE_CONTEXT_POLL_MS > deadline) throw err;
    }
    await sleep(FEE_CONTEXT_POLL_MS);
  }
}

/** The fee allocation argument of a core choice for an allocation of the payer, with the registry's context */
export async function feeAllocationWithContext(
  registry: CantonTokenRegistry,
  allocation: CantonAllocation,
  terms: CoreFeeTerms,
  contextWaitMs: number = FEE_CONTEXT_WAIT_MS,
): Promise<CantonFeeAllocation> {
  const context = await executeTransferContext(registry, allocation.contractId, contextWaitMs);
  checkRegistryDisclosures(context.disclosedContracts);
  checkContractsAreOnSynchronizer(
    context.disclosedContracts,
    terms.synchronizerId,
    "Registry contract",
    "CoreState",
  );
  return {
    allocationContractId: allocation.contractId,
    extraArgs: new ExtraArgs({ context: context.choiceContextData, meta: { values: {} } }),
    disclosedContracts: context.disclosedContracts,
  };
}

/**
 * The payer's allocation for a fee of the core, with the registry's context for its execution.
 * Among several usable allocations (usableFeeAllocations), the one that expires first. Throws
 * when the payer has none.
 */
export async function findFeeAllocation(
  ledger: CantonLedgerClient,
  registry: CantonTokenRegistry,
  payer: string,
  terms: CoreFeeTerms,
  query: FeeAllocationQuery = {},
): Promise<CantonFeeAllocation> {
  const [allocation] = await usableFeeAllocations(ledger, payer, terms, query);
  if (!allocation)
    throw new Error(
      `${payer} has no allocation that pays the fee of ${terms.fee} (10^-10 units of ${
        terms.feeInstrument.id
      }) to ${terms.feeRecipient}${
        query.reference !== undefined ? ` with the reference ${query.reference}` : ""
      }; create one with allocateFee`,
    );
  return feeAllocationWithContext(registry, allocation, terms, query.contextWaitMs);
}

/**
 * The command that withdraws an allocation of the fee instrument that the payer funds:
 * Allocation_Withdraw, which returns the locked amount to the payer's holdings. The allocation's
 * code runs with the payer's authority, so the instrument admin must sign it.
 */
export async function withdrawFeeAllocationEnvelope(
  ledger: CantonLedgerClient,
  registry: CantonTokenRegistry,
  payer: string,
  feeInstrument: CantonInstrumentId,
  allocationContractId: string,
  commandId?: string,
): Promise<CantonCommandEnvelope> {
  const allocations = await readAllocations(ledger, payer);
  const allocation = allocations.find((candidate) => candidate.contractId === allocationContractId);
  if (!allocation) throw new Error(`${payer} funds no active allocation ${allocationContractId}`);
  if (
    !sameInstrument(allocation.instrumentId, feeInstrument) ||
    !allocation.signatories.includes(feeInstrument.admin)
  )
    throw new Error(
      `Allocation ${allocationContractId} is not an allocation of the fee instrument ${feeInstrument.id} that its admin ${feeInstrument.admin} signs`,
    );
  const context = await registry.allocationWithdrawContext(allocation.contractId);
  checkRegistryDisclosures(context.disclosedContracts);
  checkContractsAreOnSynchronizer(
    context.disclosedContracts,
    allocation.synchronizerId,
    "Registry contract",
    "allocation",
  );
  const command: CantonCommand = {
    ExerciseCommand: {
      templateId: ALLOCATION_INTERFACE_ID,
      contractId: allocation.contractId,
      choice: ALLOCATION_CHOICES.Withdraw,
      choiceArgument: {
        extraArgs: new ExtraArgs({
          context: context.choiceContextData,
          meta: { values: {} },
        }).toJson() as unknown as DamlJson,
      },
    },
  };
  return buildCommandEnvelope({
    command,
    actAs: [payer],
    disclosedContracts: context.disclosedContracts,
    synchronizerId: allocation.synchronizerId,
    ...(commandId !== undefined ? { commandId } : {}),
  });
}
