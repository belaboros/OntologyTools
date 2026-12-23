// One request to Claude: all manuals in, excludable parts and proposals out. The SDK reads the API key itself.
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import type { Extraction, Manual, Usage } from "./types.ts";

const Schema = z.object({
  excludable: z.array(z.object({
    from: z.string(), to: z.string(), kind: z.enum(["story", "how_to", "other"]), title: z.string(), reason: z.string(),
  })),
  proposals: z.array(z.object({
    key: z.string(),
    stage: z.enum(["fundamental", "frequent", "instance", "detail"]),
    level: z.number(),
    kind: z.enum(["concept", "relation", "instances", "rule", "synonym", "two_meanings", "contradiction", "outdated"]),
    question: z.string(),
    why: z.string(),
    quotes: z.array(z.object({ block: z.string(), text: z.string() })),
    options: z.array(z.object({
      label: z.string(),
      effect: z.string(),
      statement: z.string(),
      terms: z.array(z.object({
        id: z.string(), label: z.string(), type: z.enum(["class", "individual", "rule"]), altLabels: z.array(z.string()),
        definition: z.string(), facts: z.array(z.object({ name: z.string(), value: z.string() })),
      })),
      links: z.array(z.object({
        from: z.string(), kind: z.enum(["is_a", "not_a", "relation"]), property: z.string(), label: z.string(), to: z.string(),
      })),
      manualTodo: z.string().nullable(),
    })),
  })),
});

const SYSTEM = `You help a platform team turn user manuals into one governed ontology. The reader of your answer is an engineer who knows the subject but has never built an ontology. A person decides about everything you propose.

You get one or more manuals as numbered blocks, for example "[2.14] text" is block 14 of manual 2.

First, excludable. List the parts of the manuals that do not belong in an ontology: stories and other text that entertains, and step-by-step instructions that tell HOW to do something. Give the first and last block (include the heading when the whole section goes), and say in one short sentence why. Rules, limits, definitions and opening hours are not instructions, even when they stand next to some. Propose nothing from an excludable part.

Then, proposals. Each one is a small change to the ontology that a person can accept or turn down on its own. Work top-down:
- stage "fundamental": the few ideas everything else rests on, including a shared higher-level concept when the manuals imply one.
- stage "frequent": other terms that are used often, words that mean the same, and words that mean different things.
- stage "instance": only the few named, single things that other statements need.
- stage "detail": rules, limits and narrower concepts.
Within a stage, put a proposal after the ones it depends on.

level: 1 a newcomer needs it, 2 needed for first use, 3 detail for experts, 4 technical.

kind:
- concept, relation, instances, rule: one option.
- synonym: different words, across or inside manuals, for the same thing. Give options for which word is the main one. Check that the words really mean the same: similar words can differ.
- two_meanings: one word used for different things. Options: separate concepts, or one meaning.
- contradiction: statements that cannot both be followed or both be true, inside one manual or between manuals, including those that only appear once synonyms and kinds are taken into account. Quote every side. Give one option for each way to resolve it, and where it makes sense one that leaves it open and asks the authors. Never say or hint which one is right. Statements about different things are not a contradiction.
- outdated: something a manual still uses although another passage says it is gone.
Also report a term that a manual uses in a rule but never defines, as a concept whose "why" says what is missing.

quotes: copy the words exactly from one block and give its number. Every proposal needs at least one quote. Quote only the words that matter.

For each option:
- label: a short answer to the question. effect: one sentence on what it changes. For a proposal with a single option, both may be short.
- statement: one or two plain sentences that go into the ontology. No ontology jargon.
- terms: what this option adds or adds to. id in UpperCamelCase English, always the same id for the same thing. type "rule" for a rule or limit, with a label of at most six words. altLabels holds other words for it. facts holds numbers, times and units, such as {"name":"maximumHours","value":"4"}, with a lowerCamelCase name. Repeat a term from an earlier proposal only to add something to it.
- links: from and to are term ids. "is_a" for kind-of and for the class of an individual, "not_a" when something is explicitly not a kind of something, "relation" for everything else, with a lowerCamelCase property and a short label such as "lives in". For is_a and not_a, property is "". Connect each rule to what it is about.
- manualTodo: what an author should change in which manual if this option is chosen, else null.

question: a plain question that the options answer. why: one or two sentences on why you propose this and what to watch for. Use simple English everywhere.`;

const PRICE: Record<string, [number, number]> = { "claude-opus-5-6": [4, 20], "claude-opus-5-5": [4, 20], "claude-sonnet-5-6": [2, 10], "claude-haiku-5-5": [0.1, 0.5] };

export interface Known { id: string; label: string }
export interface Request { manuals: Manual[]; onlyBlocks?: ReadonlySet<string>; known?: Known[] }

export function promptFor({ manuals, onlyBlocks, known }: Request): string {
  const text = manuals.map((m) => {
    const blocks = m.blocks.filter((b) => !onlyBlocks || onlyBlocks.has(b.id));
    return blocks.length ? `Manual ${m.no}: ${m.title}\n${blocks.map((b) => `[${b.id}] ${/^h/.test(b.type) ? "# " : ""}${b.plain}`).join("\n")}` : "";
  }).filter(Boolean).join("\n\n");
  const terms = known?.length ? `\n\nThe ontology already has these terms. Reuse their ids and propose only what is new:\n${known.map((k) => `${k.id} (${k.label})`).join(", ")}` : "";
  const keep = onlyBlocks ? "\n\nA person looked at these blocks and wants to keep them, so list nothing as excludable." : "";
  return text + terms + keep;
}

export async function extract(request: Request, onProgress: (chars: number) => void): Promise<{ raw: Extraction; usage: Usage }> {
  const model = process.env.CLAUDE_MODEL?.trim() || "claude-opus-5-6";
  const started = Date.now();
  let chars = 0;
  const stream = new Anthropic().beta.messages.stream({
    model,
    max_tokens: 100000,
    thinking: { type: "adaptive" },
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "high", format: zodOutputFormat(Schema) },
    system: SYSTEM,
    messages: [{ role: "user", content: promptFor(request) }],
  });
  stream.on("text", (delta) => { chars += delta.length; onProgress(chars); });
  const message = await stream.finalMessage();
  if (message.stop_reason !== "end_turn") throw new Error(`Claude stopped early (${message.stop_reason}). Nothing was changed; please try again.`);
  const text = message.content.filter((b) => b.type === "text").at(-1)?.text ?? "";
  const { input_tokens, output_tokens } = message.usage;
  const price = PRICE[message.model];
  return {
    raw: Schema.parse(JSON.parse(text)),
    usage: { model: message.model, inputTokens: input_tokens, outputTokens: output_tokens, seconds: Math.round((Date.now() - started) / 1000), costUsd: price ? (input_tokens * price[0] + output_tokens * price[1]) / 1e6 : null },
  };
}
