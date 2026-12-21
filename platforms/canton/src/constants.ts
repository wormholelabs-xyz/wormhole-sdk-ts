import type { Network } from "@wormhole-foundation/sdk-connect";
import { nativeChainIds } from "@wormhole-foundation/sdk-connect";

/** Package name of the Wormhole core bridge Daml package */
export const CORE_PACKAGE_NAME = "wormhole-core";

/** Package id of wormhole-core 0.15.0, the only version on the guardians' approved list */
export const CORE_PACKAGE_ID = "1c9e2ffadec1637c8f908688643948a71527a58c00a41964fb0ca650acfb0225";

/**
 * The pinned wormhole-core package of a network. Guardians accept a publish under the current
 * package id, or under one retiring id during an upgrade window.
 */
export interface CorePackageIds {
  current: string;
  retiring?: string;
  /**
   * The guardians' deadline of the retiring id (RFC 3339 text or a Date): they accept a publish
   * under the retiring package only when the record time of its transaction is before this
   * instant. With it, a later publish is reported as dropped; without it, the SDK cannot tell and
   * accepts a publish under the retiring package at any time.
   */
  retiringAcceptedBefore?: string | Date;
}

/** Pinned wormhole-core packages per network; the same DAR on every network */
export const corePackageIds: { readonly [N in Network]?: CorePackageIds } = {
  Mainnet: { current: CORE_PACKAGE_ID },
  Testnet: { current: CORE_PACKAGE_ID },
  Devnet: { current: CORE_PACKAGE_ID },
};

/**
 * The Canton Coin instrument ("<DSO party>/Amulet") of each network, from the network's Scan
 * `/v0/dso` answer. Each LocalNet has its own DSO party, so Devnet takes it from the ledger
 * client option cantonCoinInstrument.
 */
export const cantonCoinInstruments: { readonly [N in Network]?: string } = {
  Mainnet: "DSO::1220b1431ef217342db44d516bb9befde802be7d8899637d290895fa58880f19accc/Amulet",
  Testnet: "DSO::1220f22a8b8f2d813c25b9a684dc4dd52b532a0174d8e73a13cdf2baabfff7518337/Amulet",
};

/** The logical id of the global synchronizer of a network. Throws for a network with none. */
export function cantonGlobalSynchronizerId(network: Network): string {
  const synchronizerId = nativeChainIds.networkChainToNativeChainId.get(network, "Canton") as
    | string
    | undefined;
  if (synchronizerId === undefined)
    throw new Error(`Canton ${network} has no global synchronizer id`);
  return synchronizerId;
}

/** The pinned package ids of a network, current first. Throws if the network has none. */
export function pinnedCorePackageIds(network: Network, override?: CorePackageIds): string[] {
  const ids = override ?? corePackageIds[network];
  if (!ids) throw new Error(`No wormhole-core package id is known for Canton ${network}`);
  return ids.retiring ? [ids.current, ids.retiring] : [ids.current];
}

/** The retiring package id of a network and the record-time deadline of its publishes */
export interface RetiringCorePackage {
  packageId: string;
  /** Exclusive: a publish counts when its record time is before this instant */
  acceptedBefore: Date;
}

/**
 * The retiring wormhole-core package of a network with its deadline, when both are configured.
 * Throws when a deadline is set without a retiring id, or is not a valid time.
 */
export function retiringCorePackage(
  network: Network,
  override?: CorePackageIds,
): RetiringCorePackage | undefined {
  const ids = override ?? corePackageIds[network];
  if (!ids || ids.retiringAcceptedBefore === undefined) return undefined;
  if (!ids.retiring)
    throw new Error("retiringAcceptedBefore is set, but there is no retiring package id");
  if (ids.retiring === ids.current) throw new Error("The retiring package id is the current one");
  const acceptedBefore = new Date(ids.retiringAcceptedBefore);
  if (Number.isNaN(acceptedBefore.getTime()))
    throw new Error(
      `retiringAcceptedBefore is not a valid time: ${String(ids.retiringAcceptedBefore)}`,
    );
  return { packageId: ids.retiring, acceptedBefore };
}

/** Module and entity of the core templates */
export const CORE_TEMPLATES = {
  CoreState: "Wormhole.Core.State:CoreState",
  EmitterRegistry: "Wormhole.Core.State:EmitterRegistry",
  Emitter: "Wormhole.Core.State:Emitter",
  ReplayRootRegistry: "Wormhole.Core.State:ReplayRootRegistry",
} as const;

/** CIP-0056 Holding interface, by package-name reference */
export const HOLDING_INTERFACE_ID =
  "#splice-api-token-holding-v1:Splice.Api.Token.HoldingV1:Holding";
/** "<module>:<entity>" of the CIP-0056 Holding interface */
export const HOLDING_INTERFACE_MODULE_AND_ENTITY = "Splice.Api.Token.HoldingV1:Holding";

/** A Daml Decimal has 10 fractional digits, so every CIP-0056 amount fits 10 decimals */
export const DAML_DECIMAL_SCALE = 10;

/** Domain-separation tag of the party hash */
export const PARTY_ADDRESS_TAG = "wormhole:v1";
/** Domain-separation tag of the NTT token address of an instrument */
export const TOKEN_ADDRESS_TAG = "wormhole:ntt-token:v1";
/** Domain-separation tag of the emitter address (State.daml emitterAddressTag) */
export const EMITTER_ADDRESS_TAG = "wormhole:emitter:v1";

/** Timeout of a read request to the JSON Ledger API */
export const LEDGER_REQUEST_TIMEOUT_MS = 15_000;
/**
 * Timeout of a submit-and-wait request. It returns after the synchronizer commits; confirmation by
 * all stakeholder participants can take longer than a read.
 */
export const LEDGER_SUBMIT_TIMEOUT_MS = 120_000;
/** Size cap of a JSON Ledger API response */
export const LEDGER_RESPONSE_MAX_BYTES = 4 * 1024 * 1024;
/** One request plus one retry with a new token after a 401 */
export const LEDGER_REQUEST_MAX_ATTEMPTS = 2;

/** Submissions of one transaction, including rebuilds after an inactive-contract rejection */
export const SUBMIT_MAX_ATTEMPTS = 3;
/**
 * Wait before the first rebuild after an inactive-contract rejection; the n-th rebuild waits n
 * times as long. The successor of the rejected contract must reach the source of the rebuild (the
 * participant's ACS, or the index of a disclosure service) before a rebuild can find it.
 */
export const SUBMIT_REBUILD_DELAY_MS = 1_000;
/**
 * Wait for the user to approve a wallet transaction. Above the 5 minutes that dapp-sdk and the
 * wallet gateway wait, so the wallet answers first.
 */
export const WALLET_APPROVAL_TIMEOUT_MS = 6 * 60_000;
/**
 * Holdings read for one party before the reader refuses. The participant applies a limit of its
 * own first: an active-contracts response has at most `http-list-max-elements-limit` elements
 * (default 200), so this bound is reached only on a participant with a raised limit.
 */
export const HOLDINGS_MAX = 1000;
/** Holdings selected as inputs of one transfer */
export const INPUT_HOLDINGS_MAX = 16;

/** Module and entity of an integrator replay trie node (consumer is not guardianGovernance) */
export const CORE_REPLAY_NODE_TEMPLATE = "Wormhole.Core.Replay:ReplayNode";
/**
 * Module and entity of a guardianGovernance replay trie node: the claimed-roots tree, the core
 * governance trie, the NTT governance tries and the NTT manager tries
 */
export const CORE_GUARDIAN_GOVERNANCE_REPLAY_NODE_TEMPLATE =
  "Wormhole.Core.Replay:GuardianGovernanceReplayNode";

/** One core disclosure service URL, or an ordered list of them */
export type CoreDisclosureServiceUrls = string | readonly string[];

/**
 * Base URLs of the core disclosure services per network, in the order a client tries them: the
 * guardians' services (`guardiand canton-disclosure-service`) first, then recovery sources that
 * serve the same routes. The services are public and the same for every user of a network, unlike
 * the JSON Ledger API, which is the user's own participant. A network is added once a service is
 * live; until then the caller passes URLs or a disclosure source of its own.
 */
export const coreDisclosureServiceUrls: { readonly [N in Network]?: readonly string[] } = {};

/** The ordered URL list of a single URL or a list */
export function coreDisclosureServiceUrlList(urls: CoreDisclosureServiceUrls): readonly string[] {
  return typeof urls === "string" ? [urls] : urls;
}

/** Disclosure sources one FallbackDisclosureSource tries, at most */
export const DISCLOSURE_SOURCES_MAX = 16;
/** Entries a disclosure source may return for the core contracts before the client refuses */
export const CORE_DISCLOSURE_ENTRIES_MAX = 16;

/** Timeout of a request to a disclosure service */
export const DISCLOSURE_REQUEST_TIMEOUT_MS = 15_000;
/**
 * Total time of one FallbackDisclosureSource lookup over all its sources: three full per-source
 * timeouts, below LEDGER_SUBMIT_TIMEOUT_MS. A caller with a shorter deadline passes totalDeadlineMs.
 */
export const DISCLOSURE_TOTAL_DEADLINE_MS = 3 * DISCLOSURE_REQUEST_TIMEOUT_MS;
/** Size cap of a disclosure service response; one entry is one created event blob */
export const DISCLOSURE_RESPONSE_MAX_BYTES = 4 * 1024 * 1024;

/** Timeout of a request to a token registry's off-ledger API */
export const REGISTRY_REQUEST_TIMEOUT_MS = 15_000;
/** Size cap of a token registry response; one disclosed contract is one created event blob */
export const REGISTRY_RESPONSE_MAX_BYTES = 4 * 1024 * 1024;
/** Disclosed contracts one registry choice context may hold before the client refuses */
export const REGISTRY_DISCLOSED_CONTRACTS_MAX = 32;

/** CIP-0056 AllocationFactory interface, by package-name reference */
export const ALLOCATION_FACTORY_INTERFACE_ID =
  "#splice-api-token-allocation-instruction-v1:Splice.Api.Token.AllocationInstructionV1:AllocationFactory";
/** CIP-0056 Allocation interface, by package-name reference */
export const ALLOCATION_INTERFACE_ID =
  "#splice-api-token-allocation-v1:Splice.Api.Token.AllocationV1:Allocation";
/** "<module>:<entity>" of the CIP-0056 Allocation interface */
export const ALLOCATION_INTERFACE_MODULE_AND_ENTITY = "Splice.Api.Token.AllocationV1:Allocation";
/** Allocations read for one party before the reader refuses */
export const ALLOCATIONS_MAX = 1000;
