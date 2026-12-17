// Error codes of the Canton ledger that settle the result of a submission.

const INACTIVE_CONTRACT_LEDGER_CODES: ReadonlySet<string> = new Set([
  "CONTRACT_NOT_FOUND",
  "LOCAL_VERDICT_INACTIVE_CONTRACTS",
  "LOCAL_VERDICT_LOCKED_CONTRACTS",
]);

/**
 * Ledger error codes that refuse a submission for good: interpretation, authorization and request
 * validation failures, and contracts that are archived or locked. Any other code, such as
 * SUBMISSION_ALREADY_IN_FLIGHT or a code added later, leaves the result unknown. DUPLICATE_COMMAND
 * has its own check: isDuplicateCommandError.
 */
const DEFINITE_REFUSAL_LEDGER_CODES: ReadonlySet<string> = new Set([
  "DAML_FAILURE",
  "DAML_AUTHORIZATION_ERROR",
  "CONTRACT_NOT_FOUND",
  "LOCAL_VERDICT_INACTIVE_CONTRACTS",
  "LOCAL_VERDICT_LOCKED_CONTRACTS",
  "INVALID_ARGUMENT",
  "INVALID_FIELD",
  "MISSING_FIELD",
  "PERMISSION_DENIED",
]);

/** A contract of the command was archived, replaced or locked: a rebuilt command can succeed */
export function isInactiveContractLedgerCode(code: string): boolean {
  return INACTIVE_CONTRACT_LEDGER_CODES.has(code);
}

/** The ledger refused the command for good: it did not and will not commit */
export function isDefiniteRefusalLedgerCode(code: string): boolean {
  return DEFINITE_REFUSAL_LEDGER_CODES.has(code);
}
