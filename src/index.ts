export { compareTools, worstSeverity } from "./compat/tools.js";
export { compareSchema } from "./compat/schema.js";
export { detectDialect } from "./compat/dialect.js";
export { createValidator, certifyWitness, isValidAgainst } from "./compat/certify.js";
export { generateCounterexample } from "./compat/witness.js";
export { checkPatternContainment } from "./compat/regex.js";
export {
  COMPLETENESS_LEDGER,
  getLedgerEntry,
  getLedgerSummary,
  findUnledgeredKeywords,
} from "./compat/ledger.js";
export { loadToolsFile, loadToolsFromUnknown, loadCatalogFile, LoadError } from "./load.js";
export { captureCatalog, serializeCatalog, writeCatalog } from "./snapshot.js";
export { formatJson, formatMarkdown, formatSarif, formatText } from "./report.js";
export {
  assembleHostCatalog,
  loadHostCatalogFile,
  loadHostCatalogFromUnknown,
  diffHostCatalogFindings,
  HOST_IDS,
} from "./host.js";
export { runBehaviorCheck, BehaviorError } from "./behavior.js";
export { CaptureError } from "./mcp/errors.js";
export { LOCKFILE_FORMAT, toLockfile, compareCaptureContext, verifyLockfileHash } from "./lock.js";
export { loadPolicyFile, applyPolicy, PolicyError } from "./policy.js";
export { parseAgainstSpec, readFileFromGitRef, GitRefError } from "./git.js";
export {
  loadTracesFile,
  replayTraces,
  formatReplayText,
  formatReplayJson,
  ReplayError,
} from "./replay.js";
export { extractTracesFromText, extractTracesFromFile, formatTracesJsonl } from "./extract-traces.js";
export { redactArgv } from "./mcp/spawn.js";
export { resolveAndValidateHttpHost } from "./mcp/http.js";
export type { AuthContext, CapturedCatalog, CaptureOptions, LaunchProfile } from "./mcp/client.js";
export type {
  CompareOptions,
  CompareResult,
  Finding,
  Schema,
  SchemaDialect,
  ProofKind,
  Severity,
  ToolDef,
  WaiverEntry,
  WaivedFinding,
  PolicyConfig,
  LedgerStatus,
  LedgerEntry,
} from "./types.js";
export type { HostId } from "./host.js";
export type { CertifyDirection, OutputCertifyMode, ValidatorHandle } from "./compat/certify.js";
export type { WitnessOptions } from "./compat/witness.js";
export type { RegexContainment } from "./compat/regex.js";
export type { LoadedCatalog } from "./load.js";
export type { Lockfile, LockfileHashCheck } from "./lock.js";
export type {
  TraceEntry,
  TraceStatus,
  TraceOutcome,
  ReplaySummary,
  ReplayResult,
} from "./replay.js";
export type { ExtractOptions, ExtractResult } from "./extract-traces.js";
