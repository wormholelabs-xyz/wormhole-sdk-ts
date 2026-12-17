import { jest } from "@jest/globals";
import type { Network } from "@wormhole-foundation/sdk-connect";
import { encoding } from "@wormhole-foundation/sdk-connect";
import type { CantonUnsignedTransaction, DisclosedContract } from "@wormhole-foundation/sdk-canton";
import {
  ALLOCATION_FACTORY_INTERFACE_ID,
  ALLOCATION_INTERFACE_ID,
  CantonLedgerClient,
  CantonTokenRegistry,
  REGISTRY_ROUTES,
  StaticDisclosureSource,
  TokenRegistryError,
  emitterAddress,
} from "@wormhole-foundation/sdk-canton";
import type { CantonFeeAllocation } from "../../src/coreContracts.js";
import { ExtraArgs } from "../../src/coreContracts.js";
import type { CantonWormholeCoreOptions } from "../../src/core.js";
import { CantonWormholeCore } from "../../src/core.js";
import { FEE_ALLOCATION_REFERENCE_PREFIX, FEE_ALLOCATION_TRANSFER_LEG_ID } from "../../src/fees.js";
import type { MockReply } from "../../../../__tests__/mocks/ledger.js";
import { mockFetch } from "../../../../__tests__/mocks/ledger.js";
import { mockRegistryContract } from "../../../../__tests__/mocks/blob.js";
import {
  SANDBOX_CORE_STATE,
  SANDBOX_EMITTER_ACTIVE_CONTRACTS,
  SANDBOX_EMITTER_REGISTRY,
  SANDBOX_GG,
  SANDBOX_PUBLISHER,
} from "../../../../__tests__/fixtures/sandbox.js";
import {
  FEE_SANDBOX_ALLOCATION_ACTIVE_CONTRACTS,
  FEE_SANDBOX_CORE_STATE,
  FEE_SANDBOX_EMITTER_REGISTRY,
  FEE_SANDBOX_GG,
  FEE_SANDBOX_INSTRUMENT_ADMIN,
  FEE_SANDBOX_PUBLISHER,
  FEE_SANDBOX_RECIPIENT,
} from "../../../../__tests__/fixtures/sandboxFee.js";

// The recorded core charges a message fee of 7 units (10^-10 of TestCoin).
const ROGUE = `rogue::1220${"cc".repeat(32)}`;
const SYNCHRONIZER = FEE_SANDBOX_CORE_STATE.synchronizerId;
const REGISTRY_PACKAGE = "cd".repeat(32);
const INSTRUMENT = { admin: FEE_SANDBOX_INSTRUMENT_ADMIN, id: "TestCoin" };
const RECORDED_ALLOCATION_EVENTS = FEE_SANDBOX_ALLOCATION_ACTIVE_CONTRACTS.map(
  (entry) => entry.contractEntry.JsActiveContract.createdEvent,
);
const LAST_ALLOCATION_CREATED_MS = Math.max(
  ...RECORDED_ALLOCATION_EVENTS.map((event) => Date.parse(event.createdAt)),
);
const LAST_ALLOCATION_SETTLE_BEFORE_MS = Math.max(
  ...RECORDED_ALLOCATION_EVENTS.map((event) =>
    Date.parse(event.createArgument.allocation.settlement.settleBefore),
  ),
);
/** A time at which three of the recorded allocations have not expired */
const RECORDED_NOW = new Date(LAST_ALLOCATION_CREATED_MS + 6 * 60_000);
const minutesFromRecordedNow = (minutes: number) =>
  new Date(RECORDED_NOW.getTime() + minutes * 60_000).toISOString();
/** A time at which every recorded allocation has expired */
const AFTER_EVERY_ALLOCATION_EXPIRES = new Date(LAST_ALLOCATION_SETTLE_BEFORE_MS + 60_000);
/** The recorded allocation of 7 units to the fee recipient that settles one hour later */
const USABLE_ALLOCATION =
  FEE_SANDBOX_ALLOCATION_ACTIVE_CONTRACTS[6].contractEntry.JsActiveContract.createdEvent.contractId;
const EIGHT_UNIT_ALLOCATION =
  FEE_SANDBOX_ALLOCATION_ACTIVE_CONTRACTS[4].contractEntry.JsActiveContract.createdEvent.contractId;
const EMPTY_META = { values: {} };

const cid = (n: number) => `00${n.toString(16).padStart(64, "0")}`;
const clone = <T>(value: T): any => JSON.parse(JSON.stringify(value));
const withoutPayload = ({ payload: _payload, ...entry }: DisclosedContract) => entry;

const factoryContract = (
  signatories = [FEE_SANDBOX_INSTRUMENT_ADMIN],
  synchronizer = SYNCHRONIZER,
) =>
  mockRegistryContract(
    {
      contractId: cid(0xf1),
      templateId: `${REGISTRY_PACKAGE}:Registry.Rules:Factory`,
      signatories,
    },
    synchronizer,
  );
const rulesContract = (synchronizer = SYNCHRONIZER) =>
  mockRegistryContract(
    {
      contractId: cid(0xf2),
      templateId: `${REGISTRY_PACKAGE}:Registry.Rules:Rules`,
      signatories: [FEE_SANDBOX_INSTRUMENT_ADMIN],
    },
    synchronizer,
  );
const CONTEXT_DATA = { values: { rules: { tag: "AV_ContractId", value: cid(0xf2) } } };
const choiceContext = (disclosedContracts: unknown[] = [rulesContract()]) => ({
  choiceContextData: CONTEXT_DATA,
  disclosedContracts,
});
const factoryReply = (disclosedContracts: unknown[] = [factoryContract(), rulesContract()]) => ({
  factoryId: cid(0xf1),
  choiceContext: choiceContext(disclosedContracts),
});

function holdingEntry(n: number, amount: string, owner = FEE_SANDBOX_PUBLISHER) {
  return {
    contractEntry: {
      JsActiveContract: {
        createdEvent: {
          contractId: cid(n),
          templateId: `${REGISTRY_PACKAGE}:Registry.Holding:Holding`,
          createdAt: minutesFromRecordedNow(-70),
          interfaceViews: [
            {
              interfaceId: `${"ab".repeat(32)}:Splice.Api.Token.HoldingV1:Holding`,
              viewValue: { owner, instrumentId: INSTRUMENT, amount, lock: null, meta: EMPTY_META },
            },
          ],
        },
        synchronizerId: SYNCHRONIZER,
        reassignmentCounter: 0,
      },
    },
  };
}

/** An ACS entry of an Emitter of the publisher under the fee core, derived from a recorded one */
function emitterEntry(
  emitterId: number,
  gg = FEE_SANDBOX_GG,
  owner = FEE_SANDBOX_PUBLISHER,
  synchronizerId: string = SYNCHRONIZER,
) {
  const entry = clone(SANDBOX_EMITTER_ACTIVE_CONTRACTS[0]);
  entry.contractEntry.JsActiveContract.synchronizerId = synchronizerId;
  const created = entry.contractEntry.JsActiveContract.createdEvent;
  created.contractId = cid(emitterId);
  created.createArgument.guardianGovernance = gg;
  created.createArgument.owner = owner;
  created.createArgument.emitterId = String(emitterId);
  created.createArgument.emitterAddress.value = encoding.hex.encode(
    emitterAddress(gg, owner, emitterId).toUint8Array(),
  );
  created.signatories = [gg, owner].sort();
  return entry;
}

function acsReplies(...responses: unknown[]): Record<string, MockReply[]> {
  return {
    "/v2/state/ledger-end": responses.map(() => ({ json: { offset: 9 } })),
    "/v2/state/active-contracts": responses.map((json) => ({ json })),
  };
}

function setup(
  ledgerReplies: Record<string, MockReply[]> = {},
  registryReplies: Record<string, MockReply[]> = {},
  options: CantonWormholeCoreOptions & {
    zeroFeeCore?: boolean;
    entries?: DisclosedContract[];
  } = {},
) {
  const ledgerMock = mockFetch(ledgerReplies);
  const registryMock = mockFetch(registryReplies);
  const ledger = new CantonLedgerClient({
    baseUrl: "https://participant.test",
    fetch: ledgerMock.fetchFunction,
  });
  const { zeroFeeCore, entries, ...coreOptions } = options;
  const coreEntries =
    entries ??
    (zeroFeeCore
      ? [clone(SANDBOX_CORE_STATE), clone(SANDBOX_EMITTER_REGISTRY)]
      : [clone(FEE_SANDBOX_CORE_STATE), clone(FEE_SANDBOX_EMITTER_REGISTRY)]);
  const core = CantonWormholeCore.withOptions(
    "Devnet" as Network,
    "Canton",
    ledger,
    { coreBridge: zeroFeeCore ? SANDBOX_GG : FEE_SANDBOX_GG },
    { disclosureSource: new StaticDisclosureSource({ core: coreEntries }), ...coreOptions },
  );
  const registry = new CantonTokenRegistry({
    baseUrl: "https://registry.test",
    fetch: registryMock.fetchFunction,
  });
  return {
    core,
    registry,
    ledgerRequests: ledgerMock.requests,
    registryRequests: registryMock.requests,
  };
}

async function collect<T>(generator: AsyncGenerator<T>): Promise<T[]> {
  const items: T[] = [];
  for await (const item of generator) items.push(item);
  return items;
}

const exerciseOf = (tx: CantonUnsignedTransaction<Network, "Canton">) =>
  (tx.transaction.commands[0] as any).ExerciseCommand;

const executeRoute = (allocation: string) =>
  REGISTRY_ROUTES.allocationExecuteTransferContext(allocation);

const CALLER_ALLOCATION: CantonFeeAllocation = {
  allocationContractId: cid(0xa1),
  extraArgs: new ExtraArgs({ context: CONTEXT_DATA, meta: EMPTY_META }),
  disclosedContracts: [rulesContract()],
};

beforeEach(() => {
  // Only the clock is set: the recorded allocations expire by it.
  jest.useFakeTimers({
    now: RECORDED_NOW,
    doNotFake: [
      "setTimeout",
      "clearTimeout",
      "setInterval",
      "clearInterval",
      "setImmediate",
      "clearImmediate",
      "nextTick",
      "queueMicrotask",
      "performance",
      "hrtime",
    ],
  });
});

afterEach(() => {
  jest.useRealTimers();
});

describe("publishMessage with a message fee", () => {
  it("needs an allocation of the fee", async () => {
    const { core } = setup(acsReplies([emitterEntry(0)]));
    await expect(collect(core.publishMessage(FEE_SANDBOX_PUBLISHER, "x", 0, 0))).rejects.toThrow(
      /The message fee is 7 \(10\^-10 units of the fee instrument\); pass options.feeRegistry, or options.feeAllocation/,
    );
  });

  it("passes the caller's allocation and discloses its contracts", async () => {
    const { core } = setup(
      acsReplies([emitterEntry(0)]),
      {},
      {
        entries: [withoutPayload(clone(FEE_SANDBOX_CORE_STATE))],
      },
    );
    const [tx] = await collect(
      core.publishMessage(FEE_SANDBOX_PUBLISHER, "x", 0, 0, { feeAllocation: CALLER_ALLOCATION }),
    );
    expect(exerciseOf(tx!).choiceArgument.feeAllocation).toEqual({
      _1: cid(0xa1),
      _2: { context: CONTEXT_DATA, meta: EMPTY_META },
    });
    expect(exerciseOf(tx!).choiceArgument.payer).toBe(FEE_SANDBOX_PUBLISHER);
    expect(tx!.transaction.disclosedContracts.map((contract) => contract.contractId)).toEqual([
      FEE_SANDBOX_CORE_STATE.contractId,
      cid(0xf2),
    ]);
  });

  it("refuses a fee contract on another synchronizer, both options, and guardianGovernance as payer", async () => {
    const elsewhere = {
      ...CALLER_ALLOCATION,
      disclosedContracts: [rulesContract("other::1220bb")],
    };
    await expect(
      collect(
        setup(acsReplies([emitterEntry(0)])).core.publishMessage(FEE_SANDBOX_PUBLISHER, "x", 0, 0, {
          feeAllocation: elsewhere,
        }),
      ),
    ).rejects.toThrow(/Fee contract .* is on synchronizer other::1220bb, the CoreState on/);
    const { core, registry } = setup(acsReplies([emitterEntry(0)]));
    await expect(
      collect(
        core.publishMessage(FEE_SANDBOX_PUBLISHER, "x", 0, 0, {
          feeAllocation: CALLER_ALLOCATION,
          feeRegistry: registry,
        }),
      ),
    ).rejects.toThrow(/Pass options.feeAllocation or options.feeRegistry, not both/);
    await expect(
      collect(
        setup(acsReplies([])).core.publishMessage(FEE_SANDBOX_GG, "x", 0, 0, {
          feeAllocation: CALLER_ALLOCATION,
        }),
      ),
    ).rejects.toThrow(/is guardianGovernance; the core refuses guardianGovernance as a fee payer/);
  });

  it("finds the sender's allocation through the registry on each build", async () => {
    const { core, registry, registryRequests } = setup(
      acsReplies(
        // The check for a missing allocation, then the build, then the rebuild.
        FEE_SANDBOX_ALLOCATION_ACTIVE_CONTRACTS,
        [emitterEntry(0)],
        FEE_SANDBOX_ALLOCATION_ACTIVE_CONTRACTS,
        [emitterEntry(0)],
        FEE_SANDBOX_ALLOCATION_ACTIVE_CONTRACTS,
      ),
      {
        [executeRoute(USABLE_ALLOCATION)]: [{ json: choiceContext() }, { json: choiceContext([]) }],
      },
    );
    const [tx, ...rest] = await collect(
      core.publishMessage(FEE_SANDBOX_PUBLISHER, "x", 0, 0, { feeRegistry: registry }),
    );
    expect(rest).toHaveLength(0);
    expect(exerciseOf(tx!).choiceArgument.feeAllocation).toEqual({
      _1: USABLE_ALLOCATION,
      _2: { context: CONTEXT_DATA, meta: EMPTY_META },
    });
    expect(tx!.transaction.disclosedContracts.map((contract) => contract.contractId)).toEqual([
      FEE_SANDBOX_CORE_STATE.contractId,
      cid(0xf2),
    ]);
    // A rebuild reads the allocation and its context again.
    const rebuilt = await tx!.rebuild!();
    expect(rebuilt.disclosedContracts).toHaveLength(1);
    expect(registryRequests).toHaveLength(2);
  });

  it("first yields the allocation of the fee when the sender has none", async () => {
    const { core, registry, registryRequests } = setup(
      acsReplies(
        // No allocation yet; the holdings that fund one; then the build of the publish.
        [],
        [holdingEntry(1, "1.0")],
        [emitterEntry(0)],
        FEE_SANDBOX_ALLOCATION_ACTIVE_CONTRACTS,
      ),
      {
        [REGISTRY_ROUTES.allocationFactory]: [{ json: factoryReply() }],
        [executeRoute(USABLE_ALLOCATION)]: [{ json: choiceContext() }],
      },
    );
    const transactions = core.publishMessage(FEE_SANDBOX_PUBLISHER, "x", 0, 0, {
      feeRegistry: registry,
    });
    const allocate = (await transactions.next()).value as CantonUnsignedTransaction<
      Network,
      "Canton"
    >;
    expect(allocate.description).toBe("CantonWormholeCore.allocateFee");
    expect(exerciseOf(allocate).choice).toBe("AllocationFactory_Allocate");
    expect(exerciseOf(allocate).choiceArgument.allocation.transferLeg.amount).toBe("0.0000000007");
    expect(exerciseOf(allocate).choiceArgument.inputHoldingCids).toEqual([cid(1)]);
    // The caller submits the allocation; the publish is built only then.
    expect(registryRequests).toHaveLength(1);
    const publish = (await transactions.next()).value as CantonUnsignedTransaction<
      Network,
      "Canton"
    >;
    expect(publish.description).toBe("CantonWormholeCore.publishMessage");
    expect(exerciseOf(publish).choiceArgument.feeAllocation._1).toBe(USABLE_ALLOCATION);
    expect((await transactions.next()).done).toBe(true);
  });

  it("at fee zero refuses an allocation and does not ask the registry", async () => {
    const zero = () =>
      setup(
        acsReplies([
          emitterEntry(0, SANDBOX_GG, SANDBOX_PUBLISHER, SANDBOX_CORE_STATE.synchronizerId),
        ]),
        {},
        {
          zeroFeeCore: true,
        },
      );
    await expect(
      collect(
        zero().core.publishMessage(SANDBOX_PUBLISHER, "x", 0, 0, {
          feeAllocation: { ...CALLER_ALLOCATION, disclosedContracts: [] },
        }),
      ),
    ).rejects.toThrow(/The message fee is zero; the core refuses a fee allocation/);
    const { core, registry, registryRequests } = zero();
    const [tx] = await collect(
      core.publishMessage(SANDBOX_PUBLISHER, "x", 0, 0, { feeRegistry: registry }),
    );
    expect(exerciseOf(tx!).choiceArgument.feeAllocation).toBeNull();
    expect(registryRequests).toHaveLength(0);
  });
});

describe("feeAllocation", () => {
  const allocationsReply = (entries: unknown = FEE_SANDBOX_ALLOCATION_ACTIVE_CONTRACTS) =>
    acsReplies(entries);

  it("selects the allocation that pays exactly the fee to the fee recipient and has not expired", async () => {
    const { core, registry, registryRequests } = setup(allocationsReply(), {
      [executeRoute(USABLE_ALLOCATION)]: [{ json: choiceContext() }],
    });
    const allocation = await core.feeAllocation(FEE_SANDBOX_PUBLISHER, registry);
    expect(allocation.allocationContractId).toBe(USABLE_ALLOCATION);
    expect(allocation.extraArgs.toJson()).toEqual({ context: CONTEXT_DATA, meta: EMPTY_META });
    expect(allocation.disclosedContracts).toEqual([rulesContract()]);
    expect(registryRequests[0]!.body).toEqual({ excludeDebugFields: true });
  });

  it("selects by the fee and the reference of the query", async () => {
    const { core, registry } = setup(allocationsReply(), {
      [executeRoute(EIGHT_UNIT_ALLOCATION)]: [{ json: choiceContext([]) }],
    });
    expect(
      (
        await core.feeAllocation(FEE_SANDBOX_PUBLISHER, registry, {
          fee: 8n,
          reference: "wormhole-fee",
        })
      ).allocationContractId,
    ).toBe(EIGHT_UNIT_ALLOCATION);
    await expect(
      setup(allocationsReply()).core.feeAllocation(FEE_SANDBOX_PUBLISHER, registry, {
        reference: "another",
      }),
    ).rejects.toThrow(
      /has no allocation that pays the fee of 7 .* with the reference another; create one with allocateFee/,
    );
  });

  it("finds none when each has expired, or when the instrument admin signs none", async () => {
    const { core, registry } = setup(allocationsReply());
    await expect(
      core.feeAllocation(FEE_SANDBOX_PUBLISHER, registry, {
        now: AFTER_EVERY_ALLOCATION_EXPIRES,
      }),
    ).rejects.toThrow(/has no allocation that pays the fee of 7/);
    const unsigned = clone(FEE_SANDBOX_ALLOCATION_ACTIVE_CONTRACTS);
    for (const entry of unsigned)
      entry.contractEntry.JsActiveContract.createdEvent.signatories = [
        FEE_SANDBOX_PUBLISHER,
        ROGUE,
      ];
    await expect(
      setup(allocationsReply(unsigned)).core.feeAllocation(FEE_SANDBOX_PUBLISHER, registry),
    ).rejects.toThrow(/has no allocation that pays the fee of 7/);
    await expect(
      setup(allocationsReply(), {}, { zeroFeeCore: true }).core.feeAllocation(
        SANDBOX_PUBLISHER,
        registry,
      ),
    ).rejects.toThrow(/No fee is due \(0\)/);
  });

  it("does not wait for the context when contextWaitMs is zero, and refuses a wrong blob", async () => {
    const notFound = setup(allocationsReply(), {
      [executeRoute(USABLE_ALLOCATION)]: [{ status: 404, json: { error: "not found" } }],
    });
    await expect(
      notFound.core.feeAllocation(FEE_SANDBOX_PUBLISHER, notFound.registry, { contextWaitMs: 0 }),
    ).rejects.toBeInstanceOf(TokenRegistryError);
    const wrongBlob = setup(allocationsReply(), {
      [executeRoute(USABLE_ALLOCATION)]: [
        { json: choiceContext([{ ...rulesContract(), contractId: cid(0xf3) }]) },
      ],
    });
    await expect(
      wrongBlob.core.feeAllocation(FEE_SANDBOX_PUBLISHER, wrongBlob.registry),
    ).rejects.toThrow(/with the blob of/);
  });

  it("asks again while the registry does not know the allocation", async () => {
    const { core, registry, registryRequests } = setup(allocationsReply(), {
      [executeRoute(USABLE_ALLOCATION)]: [
        { status: 404, json: { error: "not found" } },
        { json: choiceContext() },
      ],
    });
    const allocation = await core.feeAllocation(FEE_SANDBOX_PUBLISHER, registry, {
      contextWaitMs: 10_000,
    });
    expect(allocation.allocationContractId).toBe(USABLE_ALLOCATION);
    expect(registryRequests).toHaveLength(2);
  });

  it("reads the fee terms from the blob and applies the expected fee instrument", async () => {
    const forged = clone(FEE_SANDBOX_CORE_STATE);
    forged.payload.feeRecipient = ROGUE;
    const { registry } = setup();
    await expect(
      setup(allocationsReply(), {}, { entries: [forged] }).core.feeAllocation(
        FEE_SANDBOX_PUBLISHER,
        registry,
      ),
    ).rejects.toThrow(
      /served CoreState payload states other fee terms than the created event blob/,
    );
    await expect(
      setup(
        allocationsReply(),
        {},
        { feeInstrument: { admin: ROGUE, id: "TestCoin" } },
      ).core.feeAllocation(FEE_SANDBOX_PUBLISHER, registry),
    ).rejects.toThrow(
      /names the fee instrument TestCoin \(admin instrument-.*\), not the expected TestCoin \(admin rogue::/,
    );
  });
});

describe("allocateFee", () => {
  const holdings = [
    holdingEntry(1, "0.0000000003"),
    holdingEntry(2, "0.0000000005"),
    holdingEntry(3, "0.0000000002"),
  ];
  const factoryRoute = REGISTRY_ROUTES.allocationFactory;

  it("builds AllocationFactory_Allocate on the registry's factory", async () => {
    const { core, registry, registryRequests } = setup(
      acsReplies(holdings),
      {
        [factoryRoute]: [{ json: factoryReply() }],
      },
      { feeInstrument: INSTRUMENT },
    );
    const [tx, ...rest] = await collect(core.allocateFee(FEE_SANDBOX_PUBLISHER, registry));
    expect(rest).toHaveLength(0);
    const exercise = exerciseOf(tx!);
    expect(exercise.templateId).toBe(ALLOCATION_FACTORY_INTERFACE_ID);
    expect(exercise.contractId).toBe(cid(0xf1));
    expect(exercise.choice).toBe("AllocationFactory_Allocate");
    const argument = exercise.choiceArgument;
    expect(argument.expectedAdmin).toBe(FEE_SANDBOX_INSTRUMENT_ADMIN);
    expect(argument.requestedAt).toBe(minutesFromRecordedNow(-1));
    expect(argument.allocation.settlement).toMatchObject({
      executor: FEE_SANDBOX_PUBLISHER,
      requestedAt: minutesFromRecordedNow(-1),
      allocateBefore: minutesFromRecordedNow(10),
      settleBefore: minutesFromRecordedNow(10),
    });
    const reference = argument.allocation.settlement.settlementRef.id as string;
    expect(reference).toMatch(new RegExp(`^${FEE_ALLOCATION_REFERENCE_PREFIX}[0-9a-f]{32}$`));
    expect(argument.allocation.transferLegId).toBe(FEE_ALLOCATION_TRANSFER_LEG_ID);
    expect(argument.allocation.transferLeg).toEqual({
      sender: FEE_SANDBOX_PUBLISHER,
      receiver: FEE_SANDBOX_RECIPIENT,
      amount: "0.0000000007",
      instrumentId: INSTRUMENT,
      meta: EMPTY_META,
    });
    // Largest first, until the fee is covered.
    expect(argument.inputHoldingCids).toEqual([cid(2), cid(1)]);
    expect(argument.extraArgs).toEqual({ context: CONTEXT_DATA, meta: EMPTY_META });
    // The registry gets the same arguments with an empty context.
    expect(registryRequests[0]!.body).toEqual({
      choiceArguments: { ...argument, extraArgs: { context: EMPTY_META, meta: EMPTY_META } },
      excludeDebugFields: true,
    });
    const envelope = tx!.transaction;
    expect(envelope.actAs).toEqual([FEE_SANDBOX_PUBLISHER]);
    expect(envelope.synchronizerId).toBe(SYNCHRONIZER);
    expect(envelope.packageIdSelectionPreference).toEqual([]);
    expect(envelope.disclosedContracts).toEqual([factoryContract(), rulesContract()]);
    expect(tx!.description).toBe("CantonWormholeCore.allocateFee");
  });

  it("takes the fee, the reference and the lifetime of the options", async () => {
    const { core, registry } = setup(acsReplies(holdings), {
      [factoryRoute]: [{ json: factoryReply() }],
    });
    const [tx] = await collect(
      core.allocateFee(FEE_SANDBOX_PUBLISHER, registry, {
        fee: 1n,
        reference: "registration",
        validForMs: 60_000,
        commandId: "my-allocation",
      }),
    );
    const argument = exerciseOf(tx!).choiceArgument;
    expect(argument.allocation.transferLeg.amount).toBe("0.0000000001");
    expect(argument.allocation.settlement.settlementRef).toEqual({ id: "registration", cid: null });
    expect(argument.allocation.settlement.settleBefore).toBe(minutesFromRecordedNow(1));
    expect(argument.inputHoldingCids).toEqual([cid(2)]);
    expect(tx!.transaction.commandId).toBe("my-allocation");
  });

  it("a rebuild keeps the command id, the reference and the times, and selects holdings again", async () => {
    const { core, registry } = setup(acsReplies(holdings, [holdingEntry(4, "1.0")]), {
      [factoryRoute]: [{ json: factoryReply() }, { json: factoryReply() }],
    });
    const [tx] = await collect(core.allocateFee(FEE_SANDBOX_PUBLISHER, registry));
    const first = exerciseOf(tx!).choiceArgument;
    const rebuilt = await tx!.rebuild!();
    const second = (rebuilt.commands[0] as any).ExerciseCommand.choiceArgument;
    expect(rebuilt.commandId).toBe(tx!.transaction.commandId);
    expect(second.allocation.settlement).toEqual(first.allocation.settlement);
    expect(second.inputHoldingCids).toEqual([cid(4)]);
  });

  it("refuses a factory that the instrument admin does not sign, or that is not disclosed", async () => {
    const rogueFactory = setup(acsReplies(holdings), {
      [factoryRoute]: [{ json: factoryReply([factoryContract([ROGUE]), rulesContract()]) }],
    });
    await expect(
      collect(rogueFactory.core.allocateFee(FEE_SANDBOX_PUBLISHER, rogueFactory.registry)),
    ).rejects.toThrow(/factory .* is not signed by the instrument admin instrument-/);
    const undisclosed = setup(acsReplies(holdings), {
      [factoryRoute]: [{ json: factoryReply([rulesContract()]) }],
    });
    await expect(
      collect(undisclosed.core.allocateFee(FEE_SANDBOX_PUBLISHER, undisclosed.registry)),
    ).rejects.toThrow(/did not disclose its factory/);
    const elsewhere = setup(acsReplies(holdings), {
      [factoryRoute]: [{ json: factoryReply([factoryContract(), rulesContract("other::1220bb")]) }],
    });
    await expect(
      collect(elsewhere.core.allocateFee(FEE_SANDBOX_PUBLISHER, elsewhere.registry)),
    ).rejects.toThrow(/Registry contract .* is on synchronizer other::1220bb, the CoreState on/);
  });

  it("refuses guardianGovernance as payer, a zero fee, too few holdings, another fee instrument", async () => {
    const { core, registry } = setup(acsReplies([holdingEntry(1, "0.0000000006")]));
    await expect(collect(core.allocateFee(FEE_SANDBOX_GG, registry))).rejects.toThrow(
      /is guardianGovernance; the core refuses guardianGovernance as a fee payer/,
    );
    await expect(
      collect(core.allocateFee(FEE_SANDBOX_PUBLISHER, registry, { validForMs: 0 })),
    ).rejects.toThrow(/validForMs must be positive/);
    await expect(collect(core.allocateFee(FEE_SANDBOX_PUBLISHER, registry))).rejects.toThrow(
      /unlocked holdings of TestCoin .* cover 6 raw .* 7 raw needed/,
    );
    await expect(
      collect(setup({}, {}, { zeroFeeCore: true }).core.allocateFee(SANDBOX_PUBLISHER, registry)),
    ).rejects.toThrow(/No fee is due \(0\)/);
    await expect(
      collect(
        setup(
          {},
          {},
          { feeInstrument: { admin: FEE_SANDBOX_INSTRUMENT_ADMIN, id: "Amulet" } },
        ).core.allocateFee(FEE_SANDBOX_PUBLISHER, registry),
      ),
    ).rejects.toThrow(/names the fee instrument TestCoin .* not the expected Amulet/);
  });
});

describe("withdrawFeeAllocation", () => {
  const withdrawRoute = REGISTRY_ROUTES.allocationWithdrawContext(USABLE_ALLOCATION);

  it("builds Allocation_Withdraw with the registry's context", async () => {
    const { core, registry } = setup(acsReplies(FEE_SANDBOX_ALLOCATION_ACTIVE_CONTRACTS), {
      [withdrawRoute]: [{ json: choiceContext() }],
    });
    const [tx] = await collect(
      core.withdrawFeeAllocation(FEE_SANDBOX_PUBLISHER, registry, USABLE_ALLOCATION),
    );
    expect(exerciseOf(tx!)).toEqual({
      templateId: ALLOCATION_INTERFACE_ID,
      contractId: USABLE_ALLOCATION,
      choice: "Allocation_Withdraw",
      choiceArgument: { extraArgs: { context: CONTEXT_DATA, meta: EMPTY_META } },
    });
    expect(tx!.transaction.actAs).toEqual([FEE_SANDBOX_PUBLISHER]);
    expect(tx!.transaction.disclosedContracts).toEqual([rulesContract()]);
    expect(tx!.transaction.synchronizerId).toBe(SYNCHRONIZER);
  });

  it("refuses an allocation that the sender does not fund or that the instrument admin does not sign", async () => {
    const { core, registry } = setup(acsReplies(FEE_SANDBOX_ALLOCATION_ACTIVE_CONTRACTS));
    await expect(
      collect(core.withdrawFeeAllocation(FEE_SANDBOX_PUBLISHER, registry, cid(0x99))),
    ).rejects.toThrow(/funds no active allocation/);
    const unsigned = clone(FEE_SANDBOX_ALLOCATION_ACTIVE_CONTRACTS);
    unsigned[6].contractEntry.JsActiveContract.createdEvent.signatories = [FEE_SANDBOX_PUBLISHER];
    await expect(
      collect(
        setup(acsReplies(unsigned)).core.withdrawFeeAllocation(
          FEE_SANDBOX_PUBLISHER,
          registry,
          USABLE_ALLOCATION,
        ),
      ),
    ).rejects.toThrow(/is not an allocation of the fee instrument TestCoin that its admin/);
  });
});
