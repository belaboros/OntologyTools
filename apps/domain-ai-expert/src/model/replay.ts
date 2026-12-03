// Replays recorded model exchanges in tests and e2e (never the network). A recording is a list of
// responses served in order; `loop` repeats the last one forever; an `error` entry throws a ModelError.
import { ModelError, type Message, type ModelClient, type ModelErrorKind, type ModelEvent, type ModelRequest } from "./port.ts";

export interface RecordedResponse {
  content?: Message["content"] | Record<string, unknown>[];
  stop_reason?: Message["stop_reason"];
  usage?: Partial<Message["usage"]>;
  error?: { kind: ModelErrorKind; message: string };
}

export interface Recording {
  description?: string;
  loop?: boolean;
  responses: RecordedResponse[];
}

/** Parses a recording's JSON text (the caller reads the file). */
export function parseRecording(text: string): Recording {
  const recording = JSON.parse(text) as Recording;
  if (!Array.isArray(recording.responses)) throw new Error("a recording needs a responses array");
  return recording;
}

function toMessage(r: RecordedResponse, n: number): Message {
  const usage = { input_tokens: 0, output_tokens: 0, cache_creation_input_tokens: 0, cache_read_input_tokens: 0, ...r.usage };
  return { id: `msg_replay_${n}`, type: "message", role: "assistant", model: "replay", content: r.content ?? [], stop_reason: r.stop_reason ?? "end_turn", stop_sequence: null, usage } as unknown as Message;
}

/** Splits text into a few chunks so streaming can be observed. */
function chunks(text: string): string[] {
  const size = Math.max(1, Math.ceil(text.length / 4));
  const out: string[] = [];
  for (let i = 0; i < text.length; i += size) out.push(text.slice(i, i + size));
  return out;
}

export class ReplayModelClient implements ModelClient {
  readonly requests: ModelRequest[] = [];
  private readonly recording: Recording;
  private next = 0;

  constructor(recording: Recording) {
    this.recording = recording;
  }

  private take(): RecordedResponse {
    const { responses, loop } = this.recording;
    const response = responses[this.next] ?? (loop ? responses.at(-1) : undefined);
    if (!response) throw new ModelError("replay", "no more recorded responses");
    this.next += 1;
    return response;
  }

  async *stream(request: ModelRequest): AsyncIterable<ModelEvent> {
    this.requests.push(structuredClone({ ...request, tools: [] }));
    const response = this.take();
    if (response.error) throw new ModelError(response.error.kind, response.error.message);
    const message = toMessage(response, this.next);
    for (const block of message.content) {
      if (block.type === "text") for (const text of chunks(block.text)) yield { type: "text_delta", text };
    }
    yield { type: "final", message };
  }
}
