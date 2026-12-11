import type { DisclosureAnchor } from "../../src/anchor.js";
import { BlobEnvelopeAnchor } from "../../src/anchor.js";
import {
  CORE_PACKAGE_ID,
  DISCLOSURE_REQUEST_TIMEOUT_MS,
  DISCLOSURE_SOURCES_MAX,
  DISCLOSURE_TOTAL_DEADLINE_MS,
  LEDGER_SUBMIT_TIMEOUT_MS,
} from "../../src/constants.js";
import type { DisclosedContract, DisclosureSource } from "../../src/disclosure.js";
import { DisclosureServiceError, GuardianDisclosureSource } from "../../src/disclosure.js";
import {
  DisclosureNotFoundError,
  DisclosureSourcesFailedError,
  FallbackDisclosureSource,
  fallbackDisclosureSourceFromUrls,
} from "../../src/disclosureFallback.js";
import { CLAIMED_ROOTS_NAMESPACE, claimedRootDigest } from "../../src/replay.js";
import type { MockReply } from "../mocks/ledger.js";
import { mockFetch } from "../mocks/ledger.js";
import { SANDBOX_CORE_STATE, SANDBOX_EMITTER_REGISTRY, SANDBOX_GG } from "../fixtures/sandbox.js";
import type { ReplayNodeBlobFields } from "../fixtures/replayNodeBlob.js";
import {
  REPLAY_NODE_MODULE_AND_ENTITY,
  lfValueEncoding,
  replayNodeBlob,
  replayNodeCreateArgumentFields,
} from "../fixtures/replayNodeBlob.js";

const ROGUE = `rogue::1220${"cc".repeat(32)}`;
const CONSUMER = `consumer::1220${"dd".repeat(32)}`;
const OTHER_PACKAGE_ID = "ab".repeat(32);
const NTT_NAMESPACE = "wormhole-ntt:manager-1";
const DIGEST = `3f${"a1".repeat(31)}`;
const REPLAY_NODE_CONTRACT_ID = `00${"77".repeat(32)}`;
const SYNC = SANDBOX_CORE_STATE.synchronizerId;

const ANCHOR: DisclosureAnchor = {
  policy: { guardianGovernance: SANDBOX_GG, packageIds: [CORE_PACKAGE_ID] },
  strategy: new BlobEnvelopeAnchor(),
};

/** A guardian service answer for a disclosed contract */
const answerOf = (contract: {
  templateId: string;
  contractId: string;
  createdEventBlob: string;
  synchronizerId: string;
}): MockReply => ({
  json: {
    templateId: contract.templateId,
    contractId: contract.contractId,
    createdEventBlob: contract.createdEventBlob,
    synchronizerId: contract.synchronizerId,
    activeAtOffset: 40,
  },
});

const CORE_STATE_ANSWER = answerOf(SANDBOX_CORE_STATE);
const EMITTER_REGISTRY_ANSWER = answerOf(SANDBOX_EMITTER_REGISTRY);

function replayNodeFields(overrides: Partial<ReplayNodeBlobFields> = {}): ReplayNodeBlobFields {
  return {
    contractId: REPLAY_NODE_CONTRACT_ID,
    packageId: CORE_PACKAGE_ID,
    signatories: [SANDBOX_GG],
    guardianGovernance: SANDBOX_GG,
    namespace: NTT_NAMESPACE,
    prefix: DIGEST.slice(0, 2),
    consumedSuffixes: [DIGEST.slice(2, 3)],
    ...overrides,
  };
}

function replayNodeAnswer(
  overrides: Partial<ReplayNodeBlobFields> = {},
  templateModuleAndEntity = REPLAY_NODE_MODULE_AND_ENTITY,
): MockReply {
  const fields = replayNodeFields(overrides);
  return answerOf({
    templateId: `${fields.packageId}:${templateModuleAndEntity}`,
    contractId: fields.contractId,
    createdEventBlob: replayNodeBlob(fields),
    synchronizerId: SYNC,
  });
}

interface ServiceStub {
  replies: Record<string, MockReply[]>;
}

/** Guardian sources, one mock fetch each, with every request recorded per source */
function guardianSources(...stubs: ServiceStub[]) {
  const recorded = stubs.map((stub, index) => {
    const { fetchFunction, requests } = mockFetch(stub.replies);
    const name = `https://source-${index + 1}.test`;
    return {
      named: {
        name,
        source: new GuardianDisclosureSource({ baseUrl: name, fetch: fetchFunction }),
      },
      requests,
    };
  });
  return {
    sources: recorded.map((entry) => entry.named),
    requestsOf: (index: number) => recorded[index]!.requests.map((request) => request.path),
  };
}

function fallbackOver(
  stubs: ServiceStub[],
  timing: { perSourceTimeoutMs?: number; totalDeadlineMs?: number } = {},
) {
  const { sources, requestsOf } = guardianSources(...stubs);
  const fallback = new FallbackDisclosureSource({ sources, anchor: ANCHOR, ...timing });
  return { fallback, requestsOf };
}

const errorAnswer = (status: number): MockReply => ({
  status,
  json: { error: `status ${status}`, requestId: `r-${status}` },
});

describe("FallbackDisclosureSource: the first source fails, the second answers", () => {
  const coreStateWith = (overrides: Partial<typeof SANDBOX_CORE_STATE>) =>
    answerOf({ ...SANDBOX_CORE_STATE, ...overrides });

  it.each<[string, MockReply, RegExp]>([
    ["503", errorAnswer(503), /HTTP 503/],
    ["404", errorAnswer(404), /HTTP 404/],
    ["400", errorAnswer(400), /HTTP 400/],
    ["429", errorAnswer(429), /HTTP 429/],
    ["500", errorAnswer(500), /HTTP 500/],
    ["a timeout", "hang", /timed out after 50 ms/],
    ["a network error", new TypeError("fetch failed"), /fetch failed/],
    ["a malformed answer", { json: { templateId: 7 } }, /malformed entry/],
    [
      "an answer of another template",
      EMITTER_REGISTRY_ANSWER,
      /expected Wormhole.Core.State:CoreState/,
    ],
    [
      "an unpinned package",
      coreStateWith({
        templateId: SANDBOX_CORE_STATE.templateId.replace(CORE_PACKAGE_ID, OTHER_PACKAGE_ID),
      }),
      /has package abab/,
    ],
    [
      "a blob of another contract",
      coreStateWith({ contractId: SANDBOX_EMITTER_REGISTRY.contractId }),
      /the blob is for contract/,
    ],
  ])("CoreState: the first source gives %s", async (_case, firstReply, expectedCause) => {
    const { fallback, requestsOf } = fallbackOver(
      [
        { replies: { "/v1/core-state": [firstReply] } },
        { replies: { "/v1/core-state": [CORE_STATE_ANSWER] } },
      ],
      { perSourceTimeoutMs: 50 },
    );
    const contract = await fallback.coreContract("CoreState");
    expect(contract.contractId).toBe(SANDBOX_CORE_STATE.contractId);
    expect(contract.role).toBe("CoreState");
    expect(requestsOf(0)).toEqual(["/v1/core-state"]);
    expect(requestsOf(1)).toEqual(["/v1/core-state"]);
    // The cause of the first failure stays visible when the second source also fails.
    const failing = fallbackOver(
      [
        { replies: { "/v1/core-state": [firstReply] } },
        { replies: { "/v1/core-state": [errorAnswer(503)] } },
      ],
      { perSourceTimeoutMs: 50 },
    );
    await expect(failing.fallback.coreContract("CoreState")).rejects.toThrow(expectedCause);
  });

  it.each<[string, MockReply, RegExp]>([
    ["503", errorAnswer(503), /HTTP 503/],
    [
      "a node in another namespace",
      replayNodeAnswer({ namespace: "wormhole-ntt:other" }),
      /namespace wormhole-ntt:other/,
    ],
    [
      "a node whose prefix does not cover the digest",
      replayNodeAnswer({ prefix: "40" }),
      /prefix 40 does not cover/,
    ],
    [
      "a node of another guardianGovernance field",
      replayNodeAnswer({ guardianGovernance: ROGUE }),
      /names guardianGovernance rogue::/,
    ],
    [
      "a node not signed by guardianGovernance",
      replayNodeAnswer({ signatories: [ROGUE] }),
      /is not signed by gg-/,
    ],
    [
      "an integrator ReplayNode",
      replayNodeAnswer({}, "Wormhole.Core.Replay:ReplayNode"),
      /expected Wormhole.Core.Replay:GuardianGovernanceReplayNode/,
    ],
    [
      "a node with a fifth field",
      replayNodeAnswer({
        createArgumentFields: [
          ...replayNodeCreateArgumentFields(replayNodeFields()),
          lfValueEncoding.text("extra"),
        ],
      }),
      /has 5 fields, expected 4/,
    ],
    [
      "a node whose prefix is not a DigestNibblePrefix",
      replayNodeAnswer({
        createArgumentFields: [
          lfValueEncoding.party(SANDBOX_GG),
          lfValueEncoding.text(NTT_NAMESPACE),
          lfValueEncoding.text(DIGEST.slice(0, 2)),
          lfValueEncoding.record([lfValueEncoding.map([])]),
        ],
      }),
      /prefix is not a DigestNibblePrefix/,
    ],
  ])("replay node: the first source gives %s", async (_case, firstReply, expectedCause) => {
    const { fallback, requestsOf } = fallbackOver([
      { replies: { "/v1/replay-node": [firstReply] } },
      { replies: { "/v1/replay-node": [replayNodeAnswer()] } },
    ]);
    const node = await fallback.replayNode(SANDBOX_GG, NTT_NAMESPACE, DIGEST);
    expect(node.contractId).toBe(REPLAY_NODE_CONTRACT_ID);
    expect(requestsOf(1)).toEqual(["/v1/replay-node"]);
    const failing = fallbackOver([
      { replies: { "/v1/replay-node": [firstReply] } },
      { replies: { "/v1/replay-node": [errorAnswer(503)] } },
    ]);
    await expect(failing.fallback.replayNode(SANDBOX_GG, NTT_NAMESPACE, DIGEST)).rejects.toThrow(
      expectedCause,
    );
  });

  it("accepts the root node, whose prefix is empty", async () => {
    const { fallback } = fallbackOver([
      { replies: { "/v1/replay-node": [replayNodeAnswer({ prefix: "", consumedSuffixes: [] })] } },
    ]);
    expect((await fallback.replayNode(SANDBOX_GG, NTT_NAMESPACE, DIGEST)).contractId).toBe(
      REPLAY_NODE_CONTRACT_ID,
    );
  });
});

describe("FallbackDisclosureSource: claimed-roots node", () => {
  const pairDigest = claimedRootDigest(CONSUMER, NTT_NAMESPACE);

  it("matches the golden vector of the Daml claimedRootDigest", () => {
    expect(claimedRootDigest("GoldenConsumer", "golden-namespace")).toBe(
      "58d4dc29f0852dca5f0f626ac31c93ace1028ca0a41ba3ef972c0d681a841b4b",
    );
  });

  it("falls through a node of another namespace or a prefix off the pair digest", async () => {
    const otherNibble = pairDigest[0] === "0" ? "1" : "0";
    const { fallback, requestsOf } = fallbackOver([
      {
        replies: {
          "/v1/claimed-roots-node": [
            replayNodeAnswer({ namespace: NTT_NAMESPACE, prefix: pairDigest.slice(0, 1) }),
          ],
        },
      },
      {
        replies: {
          "/v1/claimed-roots-node": [
            replayNodeAnswer({ namespace: CLAIMED_ROOTS_NAMESPACE, prefix: otherNibble }),
          ],
        },
      },
      {
        replies: {
          "/v1/claimed-roots-node": [
            replayNodeAnswer({
              namespace: CLAIMED_ROOTS_NAMESPACE,
              prefix: pairDigest.slice(0, 3),
            }),
          ],
        },
      },
    ]);
    const node = await fallback.claimedRootsNode(CONSUMER, NTT_NAMESPACE);
    expect(node.contractId).toBe(REPLAY_NODE_CONTRACT_ID);
    expect([requestsOf(0), requestsOf(1), requestsOf(2)]).toEqual([
      ["/v1/claimed-roots-node"],
      ["/v1/claimed-roots-node"],
      ["/v1/claimed-roots-node"],
    ]);
  });
});

describe("FallbackDisclosureSource: outcomes over all sources", () => {
  it("gives a not-found error only when every source answers 404", async () => {
    const { fallback } = fallbackOver([
      { replies: { "/v1/replay-node": [errorAnswer(404)] } },
      { replies: { "/v1/replay-node": [errorAnswer(404)] } },
    ]);
    const error = await fallback.replayNode(SANDBOX_GG, NTT_NAMESPACE, DIGEST).catch((err) => err);
    expect(error).toBeInstanceOf(DisclosureNotFoundError);
    expect(error).toBeInstanceOf(DisclosureServiceError);
    expect(error.status).toBe(404);
    expect(error.retryable).toBe(false);
    expect(error.failures.map((failure: { source: string }) => failure.source)).toEqual([
      "https://source-1.test",
      "https://source-2.test",
    ]);
  });

  it("gives one retryable error that lists each source's failure when the failures differ", async () => {
    const { fallback } = fallbackOver([
      { replies: { "/v1/replay-node": [errorAnswer(404)] } },
      { replies: { "/v1/replay-node": [errorAnswer(503)] } },
      { replies: { "/v1/replay-node": [new TypeError("fetch failed")] } },
    ]);
    const error = await fallback.replayNode(SANDBOX_GG, NTT_NAMESPACE, DIGEST).catch((err) => err);
    expect(error).toBeInstanceOf(DisclosureSourcesFailedError);
    expect(error).toBeInstanceOf(DisclosureServiceError);
    expect(error.status).toBe(503);
    expect(error.retryable).toBe(true);
    expect(error.failures).toHaveLength(3);
    expect(error.message).toMatch(/source-1\.test: .*HTTP 404/);
    expect(error.message).toMatch(/source-2\.test: .*HTTP 503/);
    expect(error.message).toMatch(/source-3\.test: fetch failed/);
  });

  it("does not call later sources after a verified answer", async () => {
    const { fallback, requestsOf } = fallbackOver([
      { replies: { "/v1/replay-root-registry": [errorAnswer(503)] } },
      {
        replies: {
          "/v1/replay-root-registry": [
            answerOf({
              ...SANDBOX_EMITTER_REGISTRY,
              templateId: SANDBOX_EMITTER_REGISTRY.templateId.replace(
                "EmitterRegistry",
                "ReplayRootRegistry",
              ),
            }),
          ],
        },
      },
      { replies: { "/v1/core-state": [CORE_STATE_ANSWER] } },
      { replies: { "/v1/core-state": [CORE_STATE_ANSWER] } },
    ]);
    // Registry lookup: 503, a blob of another template, then 404 twice.
    await expect(fallback.replayRootRegistry()).rejects.toThrow(DisclosureSourcesFailedError);
    expect(await fallback.coreContract("CoreState")).toMatchObject({ role: "CoreState" });
    expect(requestsOf(2)).toEqual(["/v1/replay-root-registry", "/v1/core-state"]);
    expect(requestsOf(3)).toEqual(["/v1/replay-root-registry"]);
  });

  it("mixes sources per core contract", async () => {
    const { fallback, requestsOf } = fallbackOver([
      {
        replies: {
          "/v1/core-state": [CORE_STATE_ANSWER],
          "/v1/emitter-registry": [errorAnswer(503)],
        },
      },
      { replies: { "/v1/emitter-registry": [EMITTER_REGISTRY_ANSWER] } },
    ]);
    const entries = await fallback.core();
    expect(entries.map((entry) => [entry.role, entry.contractId])).toEqual([
      ["CoreState", SANDBOX_CORE_STATE.contractId],
      ["EmitterRegistry", SANDBOX_EMITTER_REGISTRY.contractId],
    ]);
    expect(requestsOf(0).sort()).toEqual(["/v1/core-state", "/v1/emitter-registry"]);
    expect(requestsOf(1)).toEqual(["/v1/emitter-registry"]);
  });

  it("stops at the total deadline and reports the sources it did not try", async () => {
    const calls: string[] = [];
    const hanging = (name: string): DisclosureSource => ({
      core: () => {
        calls.push(name);
        return new Promise<DisclosedContract[]>(() => {});
      },
    });
    const fallback = new FallbackDisclosureSource({
      sources: ["a", "b", "c"].map((name) => ({ name, source: hanging(name) })),
      anchor: ANCHOR,
      perSourceTimeoutMs: 60,
      totalDeadlineMs: 60,
    });
    const startedAt = Date.now();
    const error = await fallback.coreContract("CoreState").catch((err) => err);
    expect(Date.now() - startedAt).toBeLessThan(900);
    expect(error).toBeInstanceOf(DisclosureSourcesFailedError);
    expect(error.retryable).toBe(true);
    // The first source takes the whole budget.
    expect(calls[0]).toBe("a");
    expect(calls).not.toContain("c");
    expect(error.message).toMatch(/a: CoreState from a timed out after 60 ms/);
    expect(error.message).toMatch(/c: not tried: the total deadline of 60 ms passed/);
  });

  it("falls through a source that has no lookup for the request", async () => {
    const coreOnly: DisclosureSource = { core: async () => [] };
    const { sources } = guardianSources({
      replies: { "/v1/replay-node": [replayNodeAnswer()] },
    });
    const fallback = new FallbackDisclosureSource({
      sources: [{ name: "core-only", source: coreOnly }, ...sources],
      anchor: ANCHOR,
    });
    expect((await fallback.replayNode(SANDBOX_GG, NTT_NAMESPACE, DIGEST)).contractId).toBe(
      REPLAY_NODE_CONTRACT_ID,
    );
  });
});

describe("FallbackDisclosureSource: local checks before any request", () => {
  it.each<[string, () => (fallback: FallbackDisclosureSource) => Promise<unknown>, RegExp]>([
    [
      "a digest that is not 64 lowercase hex characters",
      () => (fallback) => fallback.replayNode(SANDBOX_GG, NTT_NAMESPACE, DIGEST.toUpperCase()),
      /64 lowercase hex/,
    ],
    [
      "a replay node consumer that is not guardianGovernance",
      () => (fallback) => fallback.replayNode(CONSUMER, NTT_NAMESPACE, DIGEST),
      /serve guardianGovernance tries only/,
    ],
    [
      "an empty namespace",
      () => (fallback) => fallback.replayNode(SANDBOX_GG, "", DIGEST),
      /1 to 128 characters/,
    ],
    [
      "a namespace of 129 characters",
      () => (fallback) => fallback.claimedRootsNode(CONSUMER, "n".repeat(129)),
      /1 to 128 characters/,
    ],
    [
      "a claimed-roots namespace in the core prefix",
      () => (fallback) => fallback.claimedRootsNode(CONSUMER, "wormhole-core:x"),
      /reserved for the core/,
    ],
    [
      "a consumer that is not a party",
      () => (fallback) => fallback.claimedRootsNode("not a party", NTT_NAMESPACE),
      /Invalid Canton party id/,
    ],
  ])("refuses %s", async (_case, call, expected) => {
    const { fallback, requestsOf } = fallbackOver([{ replies: {} }]);
    await expect(call()(fallback)).rejects.toThrow(expected);
    expect(requestsOf(0)).toEqual([]);
  });
});

describe("FallbackDisclosureSource: construction", () => {
  const source = (name: string) => ({
    name,
    source: new GuardianDisclosureSource({ baseUrl: `https://${name}.test` }),
  });

  it.each([0, DISCLOSURE_SOURCES_MAX + 1])("refuses %i sources", (count) => {
    const sources = Array.from({ length: count }, (_, index) => source(`s${index}`));
    expect(() => new FallbackDisclosureSource({ sources, anchor: ANCHOR })).toThrow(
      new RegExp(`1 to ${DISCLOSURE_SOURCES_MAX} disclosure sources, got ${count}`),
    );
    const urls = sources.map((entry) => `https://${entry.name}.test`);
    expect(() => fallbackDisclosureSourceFromUrls({ urls, anchor: ANCHOR })).toThrow(
      /1 to 16 disclosure sources/,
    );
  });

  it("has a default total deadline between one source timeout and the submit timeout", () => {
    expect(DISCLOSURE_TOTAL_DEADLINE_MS).toBeGreaterThanOrEqual(DISCLOSURE_REQUEST_TIMEOUT_MS);
    expect(DISCLOSURE_TOTAL_DEADLINE_MS).toBeLessThan(LEDGER_SUBMIT_TIMEOUT_MS);
  });

  it("accepts 1 and 16 sources", () => {
    for (const count of [1, DISCLOSURE_SOURCES_MAX]) {
      const sources = Array.from({ length: count }, (_, index) => source(`s${index}`));
      expect(new FallbackDisclosureSource({ sources, anchor: ANCHOR }).sourceNames).toHaveLength(
        count,
      );
    }
  });

  it("refuses a repeated source name and timeouts out of order", () => {
    expect(
      () => new FallbackDisclosureSource({ sources: [source("a"), source("a")], anchor: ANCHOR }),
    ).toThrow(/a is named twice/);
    expect(
      () =>
        new FallbackDisclosureSource({
          sources: [source("a")],
          anchor: ANCHOR,
          perSourceTimeoutMs: 100,
          totalDeadlineMs: 50,
        }),
    ).toThrow(/per-source timeout 100 ms is above the total deadline 50 ms/);
    expect(
      () =>
        new FallbackDisclosureSource({
          sources: [source("a")],
          anchor: ANCHOR,
          totalDeadlineMs: 0,
        }),
    ).toThrow(/must be positive/);
  });

  it("builds from one URL or an ordered list of URLs", async () => {
    const single = fallbackDisclosureSourceFromUrls({
      urls: "https://single.test/",
      anchor: ANCHOR,
    });
    expect(single.sourceNames).toEqual(["https://single.test"]);
    const { fetchFunction, requests } = mockFetch({
      "/v1/core-state": [errorAnswer(503)],
      "/edge/v1/core-state": [CORE_STATE_ANSWER],
    });
    const listed = fallbackDisclosureSourceFromUrls({
      urls: ["https://first.test", "https://second.test/edge"],
      anchor: ANCHOR,
      fetch: fetchFunction,
    });
    expect(listed.sourceNames).toEqual(["https://first.test", "https://second.test/edge"]);
    await expect(listed.coreContract("CoreState")).resolves.toMatchObject({ role: "CoreState" });
    expect(requests.map((request) => request.url)).toEqual([
      "https://first.test/v1/core-state",
      "https://second.test/edge/v1/core-state",
    ]);
  });
});
