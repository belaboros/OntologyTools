// The model's tools: strict JSON schemas for the Messages API and zod validators for their input.
import { z } from "zod";

const triple = { type: "string", description: "One triple in the notation of the tool results, e.g. `_:s :fromEnvironment :DEV` or `:LAB a :Environment`." } as const;

export const TOOL_DEFINITIONS = [
  {
    name: "search",
    description: "Keyword search over the ontology's elements: IRI local names, labels, definitions, comments and other text annotations, case-insensitive, best match first. Use it first to find the elements a question is about. Try synonyms or other words if nothing is found.",
    strict: true,
    input_schema: {
      type: "object",
      properties: {
        terms: { type: "array", items: { type: "string" }, description: "One or more search terms; each is matched on its own." },
        limit: { type: "integer", description: "Most results to return, 1-25." },
      },
      required: ["terms", "limit"],
      additionalProperties: false,
    },
  },
  {
    name: "describe",
    description: "Everything the ontology states or entails about one element: its triples (stated or inferred), super- and subclasses, properties with domain and range, restrictions, instances. Use the element's name exactly as the search results give it (e.g. `:PlatformResource`).",
    strict: true,
    input_schema: {
      type: "object",
      properties: { iri: { type: "string", description: "The element, as a prefixed name like `:Dataset` or a full IRI in angle brackets." } },
      required: ["iri"],
      additionalProperties: false,
    },
  },
  {
    name: "neighbours",
    description: "The elements connected to one element, and the triples connecting them, up to a given depth (1-3).",
    strict: true,
    input_schema: {
      type: "object",
      properties: {
        iri: { type: "string", description: "The element, as a prefixed name or a full IRI in angle brackets." },
        depth: { type: "integer", description: "How many steps out to go, 1-3." },
      },
      required: ["iri", "depth"],
      additionalProperties: false,
    },
  },
  {
    name: "check_statement",
    description: "Decides whether a statement is True (entailed), False (contradicts the ontology) or Unknown (neither; missing facts are never False). Split the statement into atomic parts. For each part, `given` sets up fresh individuals written `_:name` (e.g. `_:s a :PromotionStep`) and `claim` holds the triples the part asserts. A part about named elements needs no `given`. The verdicts come from the reasoner: report them, never override them.",
    strict: true,
    input_schema: {
      type: "object",
      properties: {
        parts: {
          type: "array",
          items: {
            type: "object",
            properties: {
              text: { type: "string", description: "The atomic part in plain words." },
              given: { type: "array", items: triple },
              claim: { type: "array", items: triple },
            },
            required: ["text", "given", "claim"],
            additionalProperties: false,
          },
        },
      },
      required: ["parts"],
      additionalProperties: false,
    },
  },
] as const;

export type ToolName = (typeof TOOL_DEFINITIONS)[number]["name"];

export const SearchInput = z.strictObject({ terms: z.array(z.string()).min(1), limit: z.number().int() });
export const DescribeInput = z.strictObject({ iri: z.string().min(1) });
export const NeighboursInput = z.strictObject({ iri: z.string().min(1), depth: z.number().int() });
export const CheckStatementInput = z.strictObject({
  parts: z.array(z.strictObject({ text: z.string(), given: z.array(z.string()), claim: z.array(z.string()) })).min(1),
});
