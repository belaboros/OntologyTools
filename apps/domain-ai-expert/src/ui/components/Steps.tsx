// The grey, foldable steps chip of a turn (spec 0009, FR-9): each tool call with its input and, if it
// failed, its error. Open while the turn is worked out, folded once when it completes (answer or error),
// and freely opened and folded by the user after that.
import { useEffect, useState } from "preact/hooks";
import type { ToolCallEvent } from "../../api/index.ts";

export function Steps({ calls, done }: { calls: ToolCallEvent[]; done: boolean }) {
  const [chosen, setChosen] = useState<boolean | undefined>();
  useEffect(() => {
    if (done) setChosen(undefined);
  }, [done]);
  if (calls.length === 0) return null;
  const open = chosen ?? !done;
  const onToggle = (e: Event) => {
    const now = (e.currentTarget as HTMLDetailsElement).open;
    if (now !== open) setChosen(now);
  };
  return (
    <details class="steps" data-testid="steps" open={open} onToggle={onToggle}>
      <summary>{calls.length === 1 ? "1 step" : `${calls.length} steps`}</summary>
      <ol aria-label="Steps">
        {calls.map((c) => (
          <li key={c.id} class={c.ok ? "ok" : "failed"}>
            <strong>{c.name}</strong> <code>{JSON.stringify(c.input)}</code>
            {c.error && <span class="error"> {c.error}</span>}
          </li>
        ))}
      </ol>
    </details>
  );
}
