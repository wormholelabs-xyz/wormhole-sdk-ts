// Hand-written created event blobs of Wormhole.Core.Replay:GuardianGovernanceReplayNode
// (transaction.proto, value.proto), for the anchor checks of replay node answers.
import { encoding } from "@wormhole-foundation/sdk-connect";

function varint(value: number | bigint): number[] {
  let remaining = BigInt(value);
  const bytes: number[] = [];
  do {
    let byte = Number(remaining & 0x7fn);
    remaining >>= 7n;
    if (remaining > 0n) byte |= 0x80;
    bytes.push(byte);
  } while (remaining > 0n);
  return bytes;
}

const tag = (field: number, wireType: number) => varint((field << 3) | wireType);
const lengthDelimited = (field: number, bytes: number[] | Uint8Array) => [
  ...tag(field, 2),
  ...varint(bytes.length),
  ...bytes,
];
const utf8 = (text: string) => [...encoding.bytes.encode(text)];

const lfValue = {
  unit: () => lengthDelimited(1, []),
  party: (party: string) => lengthDelimited(7, utf8(party)),
  text: (text: string) => lengthDelimited(8, utf8(text)),
  map: (entries: Array<[number[], number[]]>) =>
    lengthDelimited(
      12,
      entries.flatMap(([key, value]) =>
        lengthDelimited(1, [...lengthDelimited(1, key), ...lengthDelimited(2, value)]),
      ),
    ),
  record: (fields: number[][]) =>
    lengthDelimited(
      13,
      fields.flatMap((field) => lengthDelimited(1, lengthDelimited(1, field))),
    ),
  variant: (constructor: string, value: number[]) =>
    lengthDelimited(14, [...lengthDelimited(1, utf8(constructor)), ...lengthDelimited(2, value)]),
};

export const REPLAY_NODE_MODULE_AND_ENTITY = "Wormhole.Core.Replay:GuardianGovernanceReplayNode";

export interface ReplayNodeBlobFields {
  contractId: string;
  packageId: string;
  /** Signatories of the envelope */
  signatories: string[];
  /** The guardianGovernance field of the create argument */
  guardianGovernance: string;
  namespace: string;
  prefix: string;
  consumedSuffixes?: string[];
  /** Replaces the create argument record */
  createArgumentFields?: number[][];
}

/** The create argument fields of a GuardianGovernanceReplayNode, in Daml declaration order */
export function replayNodeCreateArgumentFields(fields: ReplayNodeBlobFields): number[][] {
  const consumedSet = lfValue.record([
    lfValue.map(
      (fields.consumedSuffixes ?? []).map((suffix) => [
        lfValue.variant("DigestNibbleSuffix", lfValue.text(suffix)),
        lfValue.unit(),
      ]),
    ),
  ]);
  return [
    lfValue.party(fields.guardianGovernance),
    lfValue.text(fields.namespace),
    lfValue.variant("DigestNibblePrefix", lfValue.text(fields.prefix)),
    consumedSet,
  ];
}

/** Base64 created event blob of a GuardianGovernanceReplayNode */
export function replayNodeBlob(fields: ReplayNodeBlobFields): string {
  const identifier = [
    ...lengthDelimited(1, utf8(fields.packageId)),
    ...["Wormhole", "Core", "Replay"].flatMap((segment) => lengthDelimited(2, utf8(segment))),
    ...lengthDelimited(3, utf8("GuardianGovernanceReplayNode")),
  ];
  const createArgument = lfValue.record(
    fields.createArgumentFields ?? replayNodeCreateArgumentFields(fields),
  );
  const fatContractInstance = [
    ...lengthDelimited(1, encoding.hex.decode(fields.contractId)),
    ...lengthDelimited(2, utf8("wormhole-core")),
    ...lengthDelimited(3, identifier),
    ...lengthDelimited(4, createArgument),
    ...[...fields.signatories].sort().flatMap((party) => lengthDelimited(5, utf8(party))),
  ];
  return encoding.b64.encode(
    new Uint8Array([
      ...lengthDelimited(1, utf8("2.1")),
      ...lengthDelimited(2, fatContractInstance),
    ]),
  );
}

export const lfValueEncoding = lfValue;
