// Wormhole messages of a Canton transaction, read as the guardian watcher reads them
// (node/pkg/watchers/canton, cantonclient messagesFromTx and decodeWormholeMessage).
import type { UniversalAddress } from "@wormhole-foundation/sdk-connect";
import type { RetiringCorePackage } from "@wormhole-foundation/sdk-canton";
import { encoding } from "@wormhole-foundation/sdk-connect";
import {
  CORE_TEMPLATES,
  decodeTime,
  emitterAddress,
  parseCantonTemplateId,
} from "@wormhole-foundation/sdk-canton";
import { CORE_CHOICES, decodePublishMessageResult } from "./coreContracts.js";

/** Exercises read from one transaction before the reader refuses */
export const TRANSACTION_EVENTS_MAX = 10_000;

/** A message the guardians accept */
export interface PublishedMessage {
  /** Derived from (registrar, owner, emitterId), as the watcher derives it */
  emitter: UniversalAddress;
  registrar: string;
  owner: string;
  emitterId: bigint;
  sequence: bigint;
  nonce: number;
  consistencyLevel: number;
  payload: Uint8Array;
}

export interface MessageFilter {
  /** The configured guardianGovernance: a message counts only with this registrar */
  guardianGovernance: string;
  /** Pinned package ids: the exercise must execute one of them */
  packageIds: readonly string[];
  /**
   * The retiring package id and its deadline. As the watcher does, a publish executed by this
   * package counts only when the record time of the transaction is before the deadline; it is
   * dropped when the transaction has no record time. Without this field, a publish under any
   * pinned package counts at any time.
   */
  retiring?: RetiringCorePackage;
  /** The record time of the transaction (JsTransaction.recordTime); used with `retiring` */
  recordTime?: string | undefined;
}

/** Why the guardians drop a publish under the retiring package, or undefined when they accept it */
function retiringPackageProblem(filter: MessageFilter): string | undefined {
  const retiring = filter.retiring!;
  let recordTime: Date;
  try {
    recordTime = decodeTime(filter.recordTime);
  } catch {
    return "the transaction has no record time to compare with the deadline";
  }
  // The record time is the sequencer's; decodeTime drops what is below a millisecond, which
  // only moves a time at the deadline's own millisecond to the deadline, where it is refused.
  if (recordTime.getTime() >= retiring.acceptedBefore.getTime())
    return `the record time ${
      filter.recordTime
    } is not before the deadline ${retiring.acceptedBefore.toISOString()}`;
  return undefined;
}

function fieldOf(value: unknown, field: string): unknown {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)[field]
    : undefined;
}

/**
 * The CreatedEvents of a transaction by contract id. A contract id with more than one
 * CreatedEvent maps to null, as in the watcher (createdEventsByContractID).
 */
function createdEventsByContractId(events: readonly unknown[]): Map<string, unknown> {
  const created = new Map<string, unknown>();
  for (const event of events) {
    const createdEvent = fieldOf(event, "CreatedEvent");
    if (typeof createdEvent !== "object" || createdEvent === null) continue;
    const contractId = fieldOf(createdEvent, "contractId");
    if (typeof contractId !== "string") continue;
    created.set(contractId, created.has(contractId) ? null : createdEvent);
  }
  return created;
}

/**
 * Why the guardians drop a publish on an Emitter that the same transaction created, or undefined
 * when they accept it (the watcher's readPartySignsExercisedEmitter): the CreatedEvent must be an
 * Emitter of the package that executes the publish, signed by guardianGovernance.
 */
function createdEmitterProblem(
  createdEvent: unknown,
  executingPackageId: string,
  guardianGovernance: string,
): string | undefined {
  if (createdEvent === null) return "the transaction creates its contract id more than once";
  const templateId = fieldOf(createdEvent, "templateId");
  if (typeof templateId !== "string") return "its CreatedEvent has no template id";
  let created: ReturnType<typeof parseCantonTemplateId>;
  try {
    created = parseCantonTemplateId(templateId);
  } catch {
    return `its CreatedEvent has the template id ${templateId.slice(0, 128)}`;
  }
  if (`${created.moduleName}:${created.entityName}` !== CORE_TEMPLATES.Emitter)
    return `the transaction creates the contract as ${created.moduleName}:${created.entityName}`;
  if (created.packageId !== executingPackageId)
    return `the transaction creates the Emitter under package ${created.packageId}, and package ${executingPackageId} executes the publish`;
  const signatories = fieldOf(createdEvent, "signatories");
  if (!Array.isArray(signatories) || !signatories.includes(guardianGovernance))
    return `guardianGovernance ${guardianGovernance} is not a signatory of the Emitter that the transaction creates`;
  return undefined;
}

/**
 * The Wormhole messages of a ledger-effects transaction. The JSON Ledger API lists every event
 * of the tree in one flat list, so a PublishMessage nested in another exercise (an NTT Transfer)
 * is found like a top-level one. As the watcher does, an exercise counts when it is a consuming
 * PublishMessage on Wormhole.Core.State:Emitter, executed by a pinned package, whose result's
 * registrar is guardianGovernance. Pinned package plus registrar also covers the watcher's
 * signatory check of an Emitter that existed before the transaction: the pinned Emitter template
 * is signed by its guardianGovernance, which is the registrar. For an Emitter that the same
 * transaction created, the watcher checks the CreatedEvent, and so does this function when the
 * reader sees it: the same package must create the Emitter and execute the publish, and
 * guardianGovernance must be a signatory. A publish under the retiring package also needs a
 * record time before the deadline (`filter.retiring`). Every other PublishMessage exercise is
 * listed in `dropped` with the reason.
 */
export function extractPublishedMessages(
  events: readonly unknown[],
  filter: MessageFilter,
): { messages: PublishedMessage[]; dropped: string[] } {
  if (events.length > TRANSACTION_EVENTS_MAX)
    throw new Error(
      `The transaction has ${events.length} events; at most ${TRANSACTION_EVENTS_MAX} are read`,
    );
  const messages: PublishedMessage[] = [];
  const dropped: string[] = [];
  const createdEvents = createdEventsByContractId(events);
  for (const event of events) {
    const exercised = fieldOf(event, "ExercisedEvent");
    if (typeof exercised !== "object" || exercised === null) continue;
    if (fieldOf(exercised, "choice") !== CORE_CHOICES.PublishMessage) continue;
    const templateId = fieldOf(exercised, "templateId");
    if (typeof templateId !== "string") continue;
    const { packageId, moduleName, entityName } = parseCantonTemplateId(templateId);
    if (`${moduleName}:${entityName}` !== CORE_TEMPLATES.Emitter) continue;
    const nodeId = String(fieldOf(exercised, "nodeId"));
    if (!filter.packageIds.includes(packageId)) {
      dropped.push(`node ${nodeId} executes package ${packageId}, which is not pinned`);
      continue;
    }
    if (filter.retiring && packageId === filter.retiring.packageId) {
      const problem = retiringPackageProblem(filter);
      if (problem !== undefined) {
        dropped.push(`node ${nodeId} executes the retiring package ${packageId}: ${problem}`);
        continue;
      }
    }
    if (fieldOf(exercised, "consuming") !== true) {
      dropped.push(`node ${nodeId} is not a consuming exercise`);
      continue;
    }
    const contractId = fieldOf(exercised, "contractId");
    if (typeof contractId === "string" && createdEvents.has(contractId)) {
      const problem = createdEmitterProblem(
        createdEvents.get(contractId),
        packageId,
        filter.guardianGovernance,
      );
      if (problem !== undefined) {
        dropped.push(`node ${nodeId} publishes on an Emitter of this transaction: ${problem}`);
        continue;
      }
    }
    const message = decodePublishMessageResult(fieldOf(exercised, "exerciseResult"));
    if (message.registrar !== filter.guardianGovernance) {
      dropped.push(
        `node ${nodeId} has registrar ${message.registrar}, not guardianGovernance ${filter.guardianGovernance}`,
      );
      continue;
    }
    messages.push({
      emitter: emitterAddress(message.registrar, message.owner, message.emitterId),
      registrar: message.registrar,
      owner: message.owner,
      emitterId: message.emitterId,
      sequence: message.sequence,
      nonce: message.nonce,
      consistencyLevel: message.consistencyLevel,
      payload: encoding.hex.decode(message.payload),
    });
  }
  return { messages, dropped };
}
