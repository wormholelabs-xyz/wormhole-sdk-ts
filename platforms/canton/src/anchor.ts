// Trust anchor checks of disclosed contracts. The configured guardianGovernance party
// is the root of trust: anyone can create a CoreState signed by parties they control, and whoever
// controls a disclosure response chooses which one the SDK uses.
import { readCreatedEventBlob } from "./blob.js";
import {
  CORE_DISCLOSURE_ENTRIES_MAX,
  CORE_GUARDIAN_GOVERNANCE_REPLAY_NODE_TEMPLATE,
  CORE_TEMPLATES,
} from "./constants.js";
import type { DisclosedContract } from "./disclosure.js";
import type { ReplayNodeLocation } from "./replay.js";
import {
  CLAIMED_ROOTS_NAMESPACE,
  claimedRootDigest,
  readGuardianGovernanceReplayNodeLocation,
} from "./replay.js";
import { parseCantonTemplateId, templateModuleAndEntity } from "./types.js";

/** What a disclosed core contract must satisfy */
export interface AnchorPolicy {
  /** The configured guardianGovernance party; it must sign every disclosed core contract */
  guardianGovernance: string;
  /** Pinned package ids: the current one, and a retiring one during an upgrade window */
  packageIds: readonly string[];
}

/**
 * How the signatory requirement is checked. The blob envelope check is the primary strategy; a
 * strategy that confirms guardianGovernance with a ledger transaction can replace it.
 */
export interface AnchorStrategy {
  checkSignatory(contract: DisclosedContract, requiredSignatory: string): Promise<void>;
}

/** The disclosed template id must carry a pinned package id */
export function checkPinnedPackage(
  contract: DisclosedContract,
  packageIds: readonly string[],
): void {
  if (packageIds.length === 0) throw new Error("No pinned package id to check against");
  const { packageId } = parseCantonTemplateId(contract.templateId);
  if (!packageIds.includes(packageId))
    throw new Error(
      `${contract.role} ${contract.contractId} has package ${packageId}; pinned: ${packageIds.join(
        ", ",
      )}`,
    );
}

/**
 * Checks the signatories in the blob's envelope. The ledger binds the blob to its contract id, so
 * the contract the command uses is the one the envelope describes. The envelope's contract id and
 * template id must also equal the disclosed ones.
 */
export class BlobEnvelopeAnchor implements AnchorStrategy {
  async checkSignatory(contract: DisclosedContract, requiredSignatory: string): Promise<void> {
    const envelope = readCreatedEventBlob(contract.createdEventBlob);
    if (envelope.contractId !== contract.contractId)
      throw new Error(
        `${contract.role}: the blob is for contract ${envelope.contractId}, not ${contract.contractId}`,
      );
    if (envelope.templateId !== contract.templateId)
      throw new Error(
        `${contract.role}: the blob has template ${envelope.templateId}, not ${contract.templateId}`,
      );
    if (!envelope.signatories.includes(requiredSignatory))
      throw new Error(
        `${contract.role} ${contract.contractId} is not signed by ${requiredSignatory}`,
      );
  }
}

/** Checks one disclosed contract: pinned package, then the signatory through the strategy */
export async function checkDisclosedContract(
  contract: DisclosedContract,
  policy: AnchorPolicy,
  strategy: AnchorStrategy = new BlobEnvelopeAnchor(),
): Promise<void> {
  checkPinnedPackage(contract, policy.packageIds);
  await strategy.checkSignatory(contract, policy.guardianGovernance);
}

/** Checks every disclosed contract; returns them unchanged when all pass */
export async function checkDisclosedContracts(
  contracts: readonly DisclosedContract[],
  policy: AnchorPolicy,
  strategy: AnchorStrategy = new BlobEnvelopeAnchor(),
): Promise<DisclosedContract[]> {
  for (const contract of contracts) await checkDisclosedContract(contract, policy, strategy);
  return [...contracts];
}

/** The policy and strategy that every answer of a disclosure source must pass */
export interface DisclosureAnchor {
  policy: AnchorPolicy;
  strategy: AnchorStrategy;
}

/** Checks the template, then the pinned package and the guardianGovernance signatory */
export async function checkDisclosedContractOfTemplate(
  contract: DisclosedContract,
  expectedModuleAndEntity: string,
  anchor: DisclosureAnchor,
): Promise<void> {
  if (templateModuleAndEntity(contract.templateId) !== expectedModuleAndEntity)
    throw new Error(
      `The disclosed ${contract.role} has template ${contract.templateId}, expected ${expectedModuleAndEntity}`,
    );
  await checkDisclosedContract(contract, anchor.policy, anchor.strategy);
}

/**
 * The one entry of a role among a source's core entries, after the anchor checks: the template is
 * the expected one, its package id is pinned, and guardianGovernance signs it.
 */
export async function checkedCoreContractOfRole(
  entries: unknown,
  role: "CoreState" | "EmitterRegistry",
  anchor: DisclosureAnchor,
): Promise<DisclosedContract> {
  if (!Array.isArray(entries) || entries.length > CORE_DISCLOSURE_ENTRIES_MAX)
    throw new Error(
      `The disclosure source returned ${
        Array.isArray(entries) ? entries.length : "no list of"
      } entries; expected at most ${CORE_DISCLOSURE_ENTRIES_MAX}`,
    );
  const matches = (entries as DisclosedContract[]).filter((entry) => entry.role === role);
  if (matches.length !== 1)
    throw new Error(
      `The disclosure source returned ${matches.length} ${role} entries; expected one`,
    );
  const contract = matches[0]!;
  if (templateModuleAndEntity(contract.templateId) !== CORE_TEMPLATES[role])
    throw new Error(
      `The disclosed ${role} has template ${contract.templateId}, expected ${CORE_TEMPLATES[role]}`,
    );
  await checkDisclosedContract(contract, anchor.policy, anchor.strategy);
  return contract;
}

/** Checks a disclosed ReplayRootRegistry: template, pinned package, guardianGovernance signatory */
export async function checkDisclosedReplayRootRegistry(
  contract: DisclosedContract,
  anchor: DisclosureAnchor,
): Promise<void> {
  await checkDisclosedContractOfTemplate(contract, CORE_TEMPLATES.ReplayRootRegistry, anchor);
}

/**
 * Checks a disclosed GuardianGovernanceReplayNode and reads its location from the created event
 * blob, which the ledger binds to the contract id. A source chooses the served payload.
 */
async function checkedGuardianGovernanceReplayNodeLocation(
  contract: DisclosedContract,
  anchor: DisclosureAnchor,
): Promise<ReplayNodeLocation> {
  await checkDisclosedContractOfTemplate(
    contract,
    CORE_GUARDIAN_GOVERNANCE_REPLAY_NODE_TEMPLATE,
    anchor,
  );
  const envelope = readCreatedEventBlob(contract.createdEventBlob);
  if (envelope.contractId !== contract.contractId)
    throw new Error(
      `${contract.role}: the blob is for contract ${envelope.contractId}, not ${contract.contractId}`,
    );
  if (envelope.templateId !== contract.templateId)
    throw new Error(
      `${contract.role}: the blob has template ${envelope.templateId}, not ${contract.templateId}`,
    );
  const location = readGuardianGovernanceReplayNodeLocation(envelope.createArgument);
  if (location.guardianGovernance !== anchor.policy.guardianGovernance)
    throw new Error(
      `${contract.role} ${contract.contractId} names guardianGovernance ${location.guardianGovernance}, not ${anchor.policy.guardianGovernance}`,
    );
  return location;
}

function checkNodeLocationCoversDigest(
  contract: DisclosedContract,
  location: ReplayNodeLocation,
  expectedNamespace: string,
  digest: string,
): void {
  if (location.namespace !== expectedNamespace)
    throw new Error(
      `${contract.role} ${contract.contractId} is in namespace ${location.namespace.slice(
        0,
        200,
      )}, not ${expectedNamespace}`,
    );
  if (!digest.startsWith(location.prefix))
    throw new Error(
      `${contract.role} ${contract.contractId}: prefix ${location.prefix} does not cover the digest ${digest}`,
    );
}

/**
 * Checks the node that a replay-node lookup returned: a GuardianGovernanceReplayNode of a pinned
 * package, signed by and naming guardianGovernance, in the requested namespace, whose prefix is a
 * prefix of the digest. The ledger checks whether the digest is consumed.
 */
export async function checkDisclosedCoveringReplayNode(
  contract: DisclosedContract,
  request: { namespace: string; digest: string },
  anchor: DisclosureAnchor,
): Promise<void> {
  const location = await checkedGuardianGovernanceReplayNodeLocation(contract, anchor);
  checkNodeLocationCoversDigest(contract, location, request.namespace, request.digest);
}

/**
 * Checks the node that a claimed-roots lookup returned: as checkDisclosedCoveringReplayNode, in the
 * claimed-roots namespace, for the digest claimedRootDigest(consumer, namespace).
 */
export async function checkDisclosedClaimedRootsNode(
  contract: DisclosedContract,
  request: { consumer: string; namespace: string },
  anchor: DisclosureAnchor,
): Promise<void> {
  const location = await checkedGuardianGovernanceReplayNodeLocation(contract, anchor);
  checkNodeLocationCoversDigest(
    contract,
    location,
    CLAIMED_ROOTS_NAMESPACE,
    claimedRootDigest(request.consumer, request.namespace),
  );
}
