// Validates a tool call's input and runs the tool. Results are plain JSON objects; errors are messages
// the model can act on.
import type { ZodType } from "zod";
import type { Evidence, ToolScope } from "./context.ts";
import { checkStatement, type PartInput } from "./check.ts";
import { describe } from "./describe.ts";
import { neighbours } from "./neighbours.ts";
import { CheckStatementInput, DescribeInput, NeighboursInput, SearchInput } from "./schemas.ts";
import { search } from "./search.ts";

export type ToolResult = { ok: true; output: unknown } | { ok: false; error: string };

type Handler = (evidence: Evidence, scope: ToolScope, input: never) => unknown;

interface Tool {
  schema: ZodType;
  run: Handler;
}

const TOOLS: Readonly<Record<string, Tool>> = {
  search: {
    schema: SearchInput,
    run: (e, s, input: { terms: string[]; limit: number }) => ({ results: search(e, s, input.terms, input.limit) }),
  },
  describe: { schema: DescribeInput, run: (e, s, input: { iri: string }) => describe(e, s, input.iri) },
  neighbours: { schema: NeighboursInput, run: (e, s, input: { iri: string; depth: number }) => neighbours(e, s, input.iri, input.depth) },
  check_statement: { schema: CheckStatementInput, run: (e, s, input: { parts: PartInput[] }) => checkStatement(e, s, input.parts) },
};

export function runTool(evidence: Evidence, scope: ToolScope, name: string, input: unknown): ToolResult {
  const tool = Object.hasOwn(TOOLS, name) ? TOOLS[name] : undefined;
  if (!tool) return { ok: false, error: `unknown tool: ${name}` };
  const parsed = tool.schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: `invalid input for ${name}: ${parsed.error.message}` };
  try {
    return { ok: true, output: tool.run(evidence, scope, parsed.data as never) };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}
