// The conversation history (FR-13): append-only within a turn, kept in memory only. Assistant content,
// thinking blocks included, is appended unchanged, so preserved thinking stays valid.
import type { MessageParam } from "../model/index.ts";

export class Conversation {
  private history: MessageParam[] = [];

  messages(): readonly MessageParam[] {
    return this.history;
  }

  push(message: MessageParam): void {
    this.history.push(message);
  }

  /** Drops everything after `length` (a turn that failed, so the user can retry it). */
  truncate(length: number): void {
    this.history.length = Math.min(this.history.length, length);
  }

  reset(): void {
    this.history = [];
  }
}
