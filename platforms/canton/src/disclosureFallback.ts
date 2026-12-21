// A disclosure source over an ordered list of sources: the guardians' core disclosure services
// first, then recovery sources that serve the same routes. Every source is trusted for liveness
// only: each answer passes the anchor checks before it is used, and a failed answer moves the
// lookup to the next source.
import type { DisclosureAnchor } from "./anchor.js";
import {
  checkDisclosedClaimedRootsNode,
  checkDisclosedCoveringReplayNode,
  checkDisclosedReplayRootRegistry,
  checkedCoreContractOfRole,
} from "./anchor.js";
import type { CoreDisclosureServiceUrls } from "./constants.js";
import {
  DISCLOSURE_REQUEST_TIMEOUT_MS,
  DISCLOSURE_SOURCES_MAX,
  DISCLOSURE_TOTAL_DEADLINE_MS,
  coreDisclosureServiceUrlList,
} from "./constants.js";
import type { CoreContractRole, DisclosedContract, DisclosureSource } from "./disclosure.js";
import { CORE_ROLES, DisclosureServiceError, GuardianDisclosureSource } from "./disclosure.js";
import type { FetchFunction } from "./ledger.js";
import {
  CORE_REPLAY_NAMESPACE_PREFIX,
  checkReplayDigestIsWellFormed,
  checkReplayNamespaceLengthIsInBounds,
} from "./replay.js";
import { parseCantonPartyId } from "./types.js";

/** A disclosure source and the name that error messages give it */
export interface NamedDisclosureSource {
  name: string;
  source: DisclosureSource;
}

/** Why one source gave no usable answer */
export interface DisclosureSourceFailure {
  source: string;
  cause: Error;
}

const FAILURE_MESSAGE_MAX_CHARACTERS = 300;

function failureList(failures: readonly DisclosureSourceFailure[]): string {
  return failures
    .map(
      (failure) =>
        `${failure.source}: ${failure.cause.message.slice(0, FAILURE_MESSAGE_MAX_CHARACTERS)}`,
    )
    .join("; ");
}

/** Every source answered HTTP 404 for the lookup */
export class DisclosureNotFoundError extends DisclosureServiceError {
  constructor(
    lookup: string,
    readonly failures: readonly DisclosureSourceFailure[],
  ) {
    super(lookup, 404, undefined, undefined);
    this.name = "DisclosureNotFoundError";
    this.message = `every disclosure source answered not found for ${lookup}: ${failureList(
      failures,
    )}`;
  }
}

/** No source gave a verified answer, and at least one failure was not a 404; retryable */
export class DisclosureSourcesFailedError extends DisclosureServiceError {
  constructor(
    lookup: string,
    readonly failures: readonly DisclosureSourceFailure[],
  ) {
    super(lookup, 503, undefined, undefined);
    this.name = "DisclosureSourcesFailedError";
    this.message = `no disclosure source gave a verified ${lookup}: ${failureList(failures)}`;
  }
}

export interface FallbackDisclosureSourceOptions {
  /** 1 to DISCLOSURE_SOURCES_MAX sources, in the order they are tried */
  sources: readonly NamedDisclosureSource[];
  anchor: DisclosureAnchor;
  /** Time one source has for one answer, its checks included. Default: DISCLOSURE_REQUEST_TIMEOUT_MS */
  perSourceTimeoutMs?: number;
  /** Time one lookup has over all sources. Default: DISCLOSURE_TOTAL_DEADLINE_MS */
  totalDeadlineMs?: number;
}

function asError(thrown: unknown): Error {
  return thrown instanceof Error ? thrown : new Error(String(thrown));
}

function withinTimeout<T>(pending: Promise<T>, timeoutMs: number, what: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const expiry = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(
      () => reject(new Error(`${what} timed out after ${timeoutMs} ms`)),
      timeoutMs,
    );
  });
  return Promise.race([pending, expiry]).finally(() => clearTimeout(timer));
}

function checkTimeoutIsPositive(timeoutMs: number, what: string): void {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0)
    throw new Error(`The ${what} must be positive, got ${timeoutMs}`);
}

/**
 * Tries its sources in order for each lookup on its own: a core() call can take the CoreState
 * from one source and the EmitterRegistry from another. It moves to the next source on any
 * failure: an HTTP error of any status, a timeout, a network error, a malformed answer, or an
 * answer that fails the anchor checks. It throws DisclosureNotFoundError only when every source
 * answered 404, else DisclosureSourcesFailedError, which lists each source's failure.
 *
 * SECURITY: the anchor checks run on every answer here, and the core client runs them again.
 * A pending source call that the deadline cut off ends with its own request timeout.
 */
export class FallbackDisclosureSource implements DisclosureSource {
  private readonly sources: readonly NamedDisclosureSource[];
  private readonly anchor: DisclosureAnchor;
  private readonly perSourceTimeoutMs: number;
  private readonly totalDeadlineMs: number;

  constructor(options: FallbackDisclosureSourceOptions) {
    const sourceCount = options.sources.length;
    if (sourceCount < 1 || sourceCount > DISCLOSURE_SOURCES_MAX)
      throw new Error(
        `A FallbackDisclosureSource takes 1 to ${DISCLOSURE_SOURCES_MAX} disclosure sources, got ${sourceCount}`,
      );
    const names = new Set<string>();
    for (const { name } of options.sources) {
      if (names.has(name))
        throw new Error(`Disclosure source names must differ; ${name} is named twice`);
      names.add(name);
    }
    parseCantonPartyId(options.anchor.policy.guardianGovernance);
    if (options.anchor.policy.packageIds.length === 0)
      throw new Error("The disclosure anchor has no pinned package id");
    const perSourceTimeoutMs = options.perSourceTimeoutMs ?? DISCLOSURE_REQUEST_TIMEOUT_MS;
    const totalDeadlineMs = options.totalDeadlineMs ?? DISCLOSURE_TOTAL_DEADLINE_MS;
    checkTimeoutIsPositive(perSourceTimeoutMs, "per-source timeout");
    checkTimeoutIsPositive(totalDeadlineMs, "total deadline");
    if (perSourceTimeoutMs > totalDeadlineMs)
      throw new Error(
        `The per-source timeout ${perSourceTimeoutMs} ms is above the total deadline ${totalDeadlineMs} ms`,
      );
    this.sources = [...options.sources];
    this.anchor = options.anchor;
    this.perSourceTimeoutMs = perSourceTimeoutMs;
    this.totalDeadlineMs = totalDeadlineMs;
  }

  /** The source names in the order they are tried */
  get sourceNames(): readonly string[] {
    return this.sources.map((entry) => entry.name);
  }

  /** The current CoreState and EmitterRegistry, each from the first source that gives it verified */
  async core(): Promise<DisclosedContract[]> {
    return Promise.all([
      this.coreContract(CORE_ROLES.CoreState),
      this.coreContract(CORE_ROLES.EmitterRegistry),
    ]);
  }

  async coreContract(role: CoreContractRole): Promise<DisclosedContract> {
    return this.firstVerifiedAnswer(role, async ({ source }) => {
      const entries = source.coreContract ? [await source.coreContract(role)] : await source.core();
      return checkedCoreContractOfRole(entries, role, this.anchor);
    });
  }

  async replayRootRegistry(): Promise<DisclosedContract> {
    return this.firstVerifiedAnswer("ReplayRootRegistry", async ({ name, source }) => {
      if (!source.replayRootRegistry) throw new Error(`${name} has no ReplayRootRegistry lookup`);
      const contract = await source.replayRootRegistry();
      await checkDisclosedReplayRootRegistry(contract, this.anchor);
      return contract;
    });
  }

  /** The covering node of a guardianGovernance trie; consumer must be guardianGovernance */
  async replayNode(
    consumer: string,
    namespace: string,
    digest: string,
  ): Promise<DisclosedContract> {
    if (parseCantonPartyId(consumer) !== this.anchor.policy.guardianGovernance)
      throw new Error(
        `The core disclosure services serve guardianGovernance tries only; consumer ${consumer} is not ${this.anchor.policy.guardianGovernance}`,
      );
    checkReplayNamespaceLengthIsInBounds(namespace);
    checkReplayDigestIsWellFormed(digest);
    return this.firstVerifiedAnswer("replayNode", async ({ name, source }) => {
      if (!source.replayNode) throw new Error(`${name} has no replay node lookup`);
      const contract = await source.replayNode(consumer, namespace, digest);
      await checkDisclosedCoveringReplayNode(contract, { namespace, digest }, this.anchor);
      return contract;
    });
  }

  /** The claimed-roots node that a claim of (consumer, namespace) consumes in */
  async claimedRootsNode(consumer: string, namespace: string): Promise<DisclosedContract> {
    parseCantonPartyId(consumer);
    checkReplayNamespaceLengthIsInBounds(namespace);
    if (namespace.startsWith(CORE_REPLAY_NAMESPACE_PREFIX))
      throw new Error(
        `The replay namespace ${namespace} is reserved for the core (prefix ${CORE_REPLAY_NAMESPACE_PREFIX})`,
      );
    return this.firstVerifiedAnswer("claimedRootsNode", async ({ name, source }) => {
      if (!source.claimedRootsNode) throw new Error(`${name} has no claimed-roots node lookup`);
      const contract = await source.claimedRootsNode(consumer, namespace);
      await checkDisclosedClaimedRootsNode(contract, { consumer, namespace }, this.anchor);
      return contract;
    });
  }

  private async firstVerifiedAnswer(
    lookup: string,
    verifiedAnswerOf: (entry: NamedDisclosureSource) => Promise<DisclosedContract>,
  ): Promise<DisclosedContract> {
    const deadlineAt = Date.now() + this.totalDeadlineMs;
    const failures: DisclosureSourceFailure[] = [];
    for (const entry of this.sources) {
      const remainingMs = deadlineAt - Date.now();
      if (remainingMs <= 0) {
        failures.push({
          source: entry.name,
          cause: new Error(`not tried: the total deadline of ${this.totalDeadlineMs} ms passed`),
        });
        continue;
      }
      try {
        return await withinTimeout(
          verifiedAnswerOf(entry),
          Math.min(this.perSourceTimeoutMs, remainingMs),
          `${lookup} from ${entry.name}`,
        );
      } catch (thrown) {
        failures.push({ source: entry.name, cause: asError(thrown) });
      }
    }
    if (failures.length !== this.sources.length)
      throw new Error(`${lookup}: ${failures.length} failures for ${this.sources.length} sources`);
    const everySourceAnsweredNotFound = failures.every(
      ({ cause }) => cause instanceof DisclosureServiceError && cause.status === 404,
    );
    if (everySourceAnsweredNotFound) throw new DisclosureNotFoundError(lookup, failures);
    throw new DisclosureSourcesFailedError(lookup, failures);
  }
}

export interface FallbackDisclosureSourceFromUrlsOptions {
  /** One core disclosure service URL, or 1 to DISCLOSURE_SOURCES_MAX URLs in the order they are tried */
  urls: CoreDisclosureServiceUrls;
  anchor: DisclosureAnchor;
  fetch?: FetchFunction;
  perSourceTimeoutMs?: number;
  totalDeadlineMs?: number;
}

/** A FallbackDisclosureSource over GuardianDisclosureSources, one per URL, named by their URLs */
export function fallbackDisclosureSourceFromUrls(
  options: FallbackDisclosureSourceFromUrlsOptions,
): FallbackDisclosureSource {
  const urls = coreDisclosureServiceUrlList(options.urls);
  if (urls.length > DISCLOSURE_SOURCES_MAX)
    throw new Error(
      `A FallbackDisclosureSource takes 1 to ${DISCLOSURE_SOURCES_MAX} disclosure sources, got ${urls.length}`,
    );
  const sources = urls.map((baseUrl) => {
    const source = new GuardianDisclosureSource({
      baseUrl,
      ...(options.fetch ? { fetch: options.fetch } : {}),
    });
    return { name: source.baseUrl, source };
  });
  return new FallbackDisclosureSource({
    sources,
    anchor: options.anchor,
    ...(options.perSourceTimeoutMs !== undefined
      ? { perSourceTimeoutMs: options.perSourceTimeoutMs }
      : {}),
    ...(options.totalDeadlineMs !== undefined ? { totalDeadlineMs: options.totalDeadlineMs } : {}),
  });
}
