// Public entry point of the evidence-tools component (plan 0008).
export { allowedElement, createEvidence, type Evidence, type ToolScope } from "./context.ts";
export { TOOL_DEFINITIONS, type ToolName } from "./schemas.ts";
export { runTool, type ToolResult } from "./run.ts";
export type { PartOutput } from "./check.ts";
export type { EvidenceTriple } from "./triples.ts";
