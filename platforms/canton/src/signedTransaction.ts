// A transaction that an external party prepared through /v2/interactive-submission/prepare and
// signed, in the form of the JSON Ledger API execute request.
import { parseCantonPartyId } from "./types.js";

/** One signature of the prepared transaction hash */
export interface CantonTransactionSignature {
  format: string;
  /** Base64 */
  signature: string;
  /** Fingerprint of the signing key */
  signedBy: string;
  signingAlgorithmSpec: string;
}

export interface CantonPartySignatures {
  party: string;
  signatures: CantonTransactionSignature[];
}

export type CantonHashingSchemeVersion =
  | "HASHING_SCHEME_VERSION_V2"
  | "HASHING_SCHEME_VERSION_V3"
  | "HASHING_SCHEME_VERSION_V4";

export type CantonDeduplicationPeriod =
  | { DeduplicationDuration: { value: { seconds: number; nanos: number } } }
  | { DeduplicationOffset: { value: number } }
  | { Empty: Record<string, never> };

/** The SignedTx of the Canton platform, for CantonPlatform.sendWait */
export interface CantonSignedTransaction {
  /** Base64 of the PreparedTransaction that the prepare request returned */
  preparedTransaction: string;
  hashingSchemeVersion: CantonHashingSchemeVersion;
  partySignatures: CantonPartySignatures[];
  /** A LedgerString; a fresh value for each submission */
  submissionId: string;
  deduplicationPeriod?: CantonDeduplicationPeriod;
  /** Required only when the token is not a user token */
  userId?: string;
}

const HASHING_SCHEME_VERSIONS: ReadonlySet<string> = new Set([
  "HASHING_SCHEME_VERSION_V2",
  "HASHING_SCHEME_VERSION_V3",
  "HASHING_SCHEME_VERSION_V4",
]);
const BASE64_PATTERN = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;
const LEDGER_STRING_PATTERN = /^[A-Za-z0-9#:\-_/ ]{1,255}$/;
const NANOS_PER_SECOND = 1_000_000_000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseNonEmptyString(value: unknown, what: string): string {
  if (typeof value !== "string" || value.length === 0)
    throw new Error(`${what} is not a non-empty string`);
  return value;
}

function parseBase64(value: unknown, what: string): string {
  const text = parseNonEmptyString(value, what);
  if (!BASE64_PATTERN.test(text)) throw new Error(`${what} is not base64`);
  return text;
}

function parseNonNegativeSafeInteger(value: unknown, what: string): number {
  if (!Number.isSafeInteger(value) || (value as number) < 0)
    throw new Error(`${what} is not a non-negative integer`);
  return value as number;
}

function parseSignature(value: unknown, what: string): CantonTransactionSignature {
  if (!isRecord(value)) throw new Error(`${what} is not an object`);
  return {
    format: parseNonEmptyString(value["format"], `${what}.format`),
    signature: parseBase64(value["signature"], `${what}.signature`),
    signedBy: parseNonEmptyString(value["signedBy"], `${what}.signedBy`),
    signingAlgorithmSpec: parseNonEmptyString(
      value["signingAlgorithmSpec"],
      `${what}.signingAlgorithmSpec`,
    ),
  };
}

function parsePartySignatures(value: unknown): CantonPartySignatures[] {
  if (!Array.isArray(value) || value.length === 0)
    throw new Error("partySignatures is not a non-empty list");
  const parties = new Set<string>();
  return value.map((entry, index) => {
    const what = `partySignatures[${index}]`;
    if (!isRecord(entry)) throw new Error(`${what} is not an object`);
    const party = parseCantonPartyId(parseNonEmptyString(entry["party"], `${what}.party`));
    if (parties.has(party)) throw new Error(`${what}: party ${party} has two entries`);
    parties.add(party);
    const signatures = entry["signatures"];
    if (!Array.isArray(signatures) || signatures.length === 0)
      throw new Error(`${what}.signatures is not a non-empty list`);
    return {
      party,
      signatures: signatures.map((signature, signatureIndex) =>
        parseSignature(signature, `${what}.signatures[${signatureIndex}]`),
      ),
    };
  });
}

function parseDeduplicationPeriod(value: unknown): CantonDeduplicationPeriod {
  if (!isRecord(value)) throw new Error("deduplicationPeriod is not an object");
  const forms = Object.keys(value);
  if (forms.length !== 1) throw new Error("deduplicationPeriod must have exactly one form");
  const form = forms[0]!;
  const body = value[form];
  switch (form) {
    case "DeduplicationDuration": {
      const duration = isRecord(body) ? body["value"] : undefined;
      if (!isRecord(duration)) throw new Error("DeduplicationDuration has no value");
      const seconds = parseNonNegativeSafeInteger(
        duration["seconds"],
        "DeduplicationDuration seconds",
      );
      const nanos = parseNonNegativeSafeInteger(duration["nanos"], "DeduplicationDuration nanos");
      if (nanos >= NANOS_PER_SECOND)
        throw new Error("DeduplicationDuration nanos is not below one second");
      return { DeduplicationDuration: { value: { seconds, nanos } } };
    }
    case "DeduplicationOffset": {
      const offset = isRecord(body) ? body["value"] : undefined;
      return {
        DeduplicationOffset: { value: parseNonNegativeSafeInteger(offset, "DeduplicationOffset") },
      };
    }
    case "Empty":
      if (!isRecord(body) || Object.keys(body).length !== 0)
        throw new Error("deduplicationPeriod Empty is not an empty object");
      return { Empty: {} };
    default:
      throw new Error(`deduplicationPeriod form ${form} is not known`);
  }
}

/** Parses a signed transaction; every field is checked before the first request is sent */
export function parseCantonSignedTransaction(value: unknown): CantonSignedTransaction {
  if (!isRecord(value)) throw new Error("The signed Canton transaction is not an object");
  const preparedTransaction = parseBase64(value["preparedTransaction"], "preparedTransaction");
  const hashingSchemeVersion = value["hashingSchemeVersion"];
  if (
    typeof hashingSchemeVersion !== "string" ||
    !HASHING_SCHEME_VERSIONS.has(hashingSchemeVersion)
  )
    throw new Error(`hashingSchemeVersion ${String(hashingSchemeVersion)} is not V2, V3 or V4`);
  const submissionId = parseNonEmptyString(value["submissionId"], "submissionId");
  if (!LEDGER_STRING_PATTERN.test(submissionId))
    throw new Error(`submissionId ${submissionId} is not a LedgerString of 1 to 255 characters`);
  return {
    preparedTransaction,
    hashingSchemeVersion: hashingSchemeVersion as CantonHashingSchemeVersion,
    partySignatures: parsePartySignatures(value["partySignatures"]),
    submissionId,
    ...(value["deduplicationPeriod"] === undefined
      ? {}
      : { deduplicationPeriod: parseDeduplicationPeriod(value["deduplicationPeriod"]) }),
    ...(value["userId"] === undefined
      ? {}
      : { userId: parseNonEmptyString(value["userId"], "userId") }),
  };
}
