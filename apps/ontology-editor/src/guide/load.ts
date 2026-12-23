// Node-only entry point of design-guide (spec 0007 FR-8, plan 0007 "Errors", ADR-1010): reads a guide
// file, parses its YAML and checks it against the schema. Every problem comes back as
// { file, key, reason }, so the start-up message can name all three.
import { readFileSync } from "node:fs";
import { parseDocument } from "yaml";
import type { z } from "zod";
import { guideSchema, type DesignGuide } from "./schema.ts";

export interface GuideError {
  file: string;
  /** Dotted path of the key (`shapes.class.fill`), or `(file)`, `(yaml)`, `(root)`. */
  key: string;
  reason: string;
}

export type GuideResult = { ok: true; guide: DesignGuide } | { ok: false; errors: GuideError[] };

type Issue = z.core.$ZodIssue;

/** Reasons for issues the schema leaves to zod's defaults: a missing key, a value of the wrong type. */
function defaultReason(issue: z.core.$ZodRawIssue): string | undefined {
  if (issue.code !== "invalid_type") return undefined;
  return issue.input === undefined ? "missing" : `must be a ${issue.expected}`;
}

function keyOf(path: readonly PropertyKey[]): string {
  return path.length === 0 ? "(root)" : path.map(String).join(".");
}

function toErrors(issue: Issue, file: string): GuideError[] {
  if (issue.code === "unrecognized_keys") {
    return issue.keys.map((k) => ({ file, key: keyOf([...issue.path, k]), reason: `unknown key "${k}"` }));
  }
  if (issue.path.length === 0 && issue.code === "invalid_type") return [{ file, key: "(root)", reason: "must be a mapping" }];
  return [{ file, key: keyOf(issue.path), reason: issue.message }];
}

/** Parses and checks guide YAML text; `file` names the source in the errors. */
export function parseGuide(text: string, file: string): GuideResult {
  const doc = parseDocument(text);
  if (doc.errors.length > 0) {
    return {
      ok: false,
      errors: doc.errors.map((e) => {
        const at = e.linePos?.[0];
        const where = at ? ` at line ${at.line}, column ${at.col}` : "";
        return { file, key: "(yaml)", reason: `${e.message.split("\n")[0]!.replace(/ at line \d+, column \d+:?$/, "")}${where}` };
      }),
    };
  }
  const result = guideSchema.safeParse(doc.toJS(), { error: defaultReason });
  if (result.success) return { ok: true, guide: result.data };
  return { ok: false, errors: result.error.issues.flatMap((i) => toErrors(i, file)) };
}

/** Reads and checks the guide file at `path`. */
export function loadGuide(path: string): GuideResult {
  let text: string;
  try {
    text = readFileSync(path, "utf8");
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    return { ok: false, errors: [{ file: path, key: "(file)", reason: code === "ENOENT" ? "not found" : `cannot be read (${code ?? String(error)})` }] };
  }
  return parseGuide(text, path);
}

export type { DesignGuide } from "./schema.ts";
