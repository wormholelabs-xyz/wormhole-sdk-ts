// Replay trie rules of Wormhole.Core.Replay that a client checks a disclosed replay node against.
import { encoding, keccak256 } from "@wormhole-foundation/sdk-connect";
import { lengthPrefixed } from "./address.js";
import { BlobFormatError } from "./blob.js";
import { readValue } from "./lfValue.js";

/** Prefix of every core-owned replay namespace (coreReplayNamespacePrefix) */
export const CORE_REPLAY_NAMESPACE_PREFIX = "wormhole-core:";
/** Namespace of the claimed-roots tree (claimedRootsNamespace) */
export const CLAIMED_ROOTS_NAMESPACE = "wormhole-core:replay-roots";
/** Domain tag of claimedRootDigest (claimedRootDomainTag) */
export const CLAIMED_ROOT_DOMAIN_TAG = "wormhole-core:replay-root-claim";
/** Bounds of a replay namespace in characters (replayNamespaceMinLength, replayNamespaceMaxLength) */
export const REPLAY_NAMESPACE_MIN_CHARACTERS = 1;
export const REPLAY_NAMESPACE_MAX_CHARACTERS = 128;
/** Fields of GuardianGovernanceReplayNode: guardianGovernance, namespace, prefix, consumed */
export const GUARDIAN_GOVERNANCE_REPLAY_NODE_FIELD_COUNT = 4;

const REPLAY_DIGEST = /^[0-9a-f]{64}$/;
// DigestNibblePrefix: 0 to 63 nibbles.
const DIGEST_NIBBLE_PREFIX = /^[0-9a-f]{0,63}$/;

/** Throws unless the digest is a VaaDigest: 64 lowercase hex characters */
export function checkReplayDigestIsWellFormed(digest: string): void {
  if (!REPLAY_DIGEST.test(digest))
    throw new Error("A replay digest is 64 lowercase hex characters");
}

/** Throws unless the namespace has 1 to 128 characters (checkReplayNamespaceLengthIsInBounds) */
export function checkReplayNamespaceLengthIsInBounds(namespace: string): void {
  const characterCount = [...namespace].length;
  if (
    characterCount < REPLAY_NAMESPACE_MIN_CHARACTERS ||
    characterCount > REPLAY_NAMESPACE_MAX_CHARACTERS
  )
    throw new Error(
      `A replay namespace must be ${REPLAY_NAMESPACE_MIN_CHARACTERS} to ${REPLAY_NAMESPACE_MAX_CHARACTERS} characters, got ${characterCount}`,
    );
}

/**
 * Key of (consumer, namespace) in the claimed-roots tree, as lowercase hex (Daml claimedRootDigest):
 * keccak256(utf8(tag) ‖ lp(utf8(consumer)) ‖ lp(utf8(namespace))).
 */
export function claimedRootDigest(consumer: string, namespace: string): string {
  if (consumer.length === 0) throw new Error("claimedRootDigest: empty consumer");
  checkReplayNamespaceLengthIsInBounds(namespace);
  const digest = encoding.hex.encode(
    keccak256(
      encoding.bytes.concat(
        encoding.bytes.encode(CLAIMED_ROOT_DOMAIN_TAG),
        lengthPrefixed(consumer),
        lengthPrefixed(namespace),
      ),
    ),
  );
  checkReplayDigestIsWellFormed(digest);
  return digest;
}

/** Where a GuardianGovernanceReplayNode sits: its trie and its digest prefix */
export interface ReplayNodeLocation {
  guardianGovernance: string;
  namespace: string;
  /** Lowercase hex nibbles; "" at the root */
  prefix: string;
}

/**
 * Reads guardianGovernance, namespace and prefix of a GuardianGovernanceReplayNode create
 * argument by field position (Replay.daml declaration order). The fourth field, the consumed
 * set, is only counted.
 */
export function readGuardianGovernanceReplayNodeLocation(
  createArgument: Uint8Array,
): ReplayNodeLocation {
  const record = readValue(createArgument);
  if (record.kind !== "record")
    throw new BlobFormatError(
      `GuardianGovernanceReplayNode: expected a record, found ${record.kind}`,
    );
  if (record.fields.length !== GUARDIAN_GOVERNANCE_REPLAY_NODE_FIELD_COUNT)
    throw new BlobFormatError(
      `GuardianGovernanceReplayNode has ${record.fields.length} fields, expected ${GUARDIAN_GOVERNANCE_REPLAY_NODE_FIELD_COUNT}`,
    );
  const [guardianGovernance, namespace, prefix] = record.fields;
  if (guardianGovernance?.kind !== "party")
    throw new BlobFormatError("GuardianGovernanceReplayNode.guardianGovernance is not a party");
  if (namespace?.kind !== "text")
    throw new BlobFormatError("GuardianGovernanceReplayNode.namespace is not a Text");
  if (
    prefix?.kind !== "variant" ||
    prefix.constructor !== "DigestNibblePrefix" ||
    prefix.value.kind !== "text"
  )
    throw new BlobFormatError("GuardianGovernanceReplayNode.prefix is not a DigestNibblePrefix");
  if (!DIGEST_NIBBLE_PREFIX.test(prefix.value.value))
    throw new BlobFormatError(
      `GuardianGovernanceReplayNode.prefix ${prefix.value.value.slice(
        0,
        80,
      )} is not 0 to 63 lowercase hex nibbles`,
    );
  return {
    guardianGovernance: guardianGovernance.value,
    namespace: namespace.value,
    prefix: prefix.value.value,
  };
}
