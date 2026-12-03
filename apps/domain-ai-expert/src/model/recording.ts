// Wraps a model client and keeps its responses in the replay format (`eval --record`), so a live run can
// be replayed in tests.
import type { ModelClient, ModelEvent, ModelRequest } from "./port.ts";
import type { RecordedResponse, Recording } from "./replay.ts";

export class RecordingModelClient implements ModelClient {
  private readonly inner: ModelClient;
  private readonly recording: Recording;

  constructor(inner: ModelClient, description: string) {
    this.inner = inner;
    this.recording = { description, responses: [] };
  }

  async *stream(request: ModelRequest): AsyncIterable<ModelEvent> {
    for await (const event of this.inner.stream(request)) {
      if (event.type === "final") {
        const { content, stop_reason, usage } = event.message;
        const entry: RecordedResponse = { content, stop_reason, usage };
        this.recording.responses.push(entry);
      }
      yield event;
    }
  }

  /** The recording as JSON text, ready for the caller to write. */
  serialize(): string {
    return `${JSON.stringify(this.recording, null, 2)}\n`;
  }
}
