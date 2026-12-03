// One question and its reply: tool calls, streaming text, the checked answer, usage, or an error with
// a retry (FR-6, FR-17).
import type { ToolCallEvent, UsageEvent } from "../../api/index.ts";
import type { Turn } from "../turns.ts";
import { Answer } from "./Answer.tsx";
import type { OnElement } from "./Triple.tsx";

function ToolCalls({ calls }: { calls: ToolCallEvent[] }) {
  if (calls.length === 0) return null;
  return (
    <ol class="tool-calls" aria-label="Tool calls">
      {calls.map((c) => (
        <li key={c.id} class={c.ok ? "ok" : "failed"}>
          <strong>{c.name}</strong> <code>{JSON.stringify(c.input)}</code>
          {c.error && <span class="error"> {c.error}</span>}
        </li>
      ))}
    </ol>
  );
}

function UsageLine({ usage }: { usage: UsageEvent }) {
  const cost = usage.costUsd === null ? "cost n/a" : `~$${usage.costUsd.toFixed(4)}`;
  return (
    <p class="usage" data-testid="usage">
      {usage.inputTokens.toLocaleString("en-US")} in · {usage.outputTokens.toLocaleString("en-US")} out tokens · {cost} · {(usage.elapsedMs / 1000).toFixed(1)} s
    </p>
  );
}

export function TurnView({ turn, onElement, onRetry }: { turn: Turn; onElement: OnElement; onRetry: () => void }) {
  return (
    <article class="turn" data-testid="turn">
      <p class="question">{turn.request.message}</p>
      <ToolCalls calls={turn.toolCalls} />
      {turn.answer ? <Answer answer={turn.answer} onElement={onElement} /> : turn.text && <p class="answer streaming">{turn.text}</p>}
      {turn.error && (
        <div class="error" role="alert">
          {turn.error.message}{" "}
          <button type="button" onClick={onRetry}>
            Retry
          </button>
        </div>
      )}
      {turn.usage && <UsageLine usage={turn.usage} />}
    </article>
  );
}
