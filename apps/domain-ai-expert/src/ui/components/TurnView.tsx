// One question and its reply: the steps chip, streaming text, the checked answer, usage, or an error with
// a retry (FR-6, FR-17).
import { useEffect, useMemo, useState } from "preact/hooks";
import type { UsageEvent } from "../../api/index.ts";
import { MarkdownView } from "../../markdown/index.ts";
import type { Turn } from "../turns.ts";
import { Answer } from "./Answer.tsx";
import { PendingCitation } from "./Citation.tsx";
import { Steps } from "./Steps.tsx";
import type { OnElement } from "./Triple.tsx";

const MARKER = /\[\[[^\]]*\]\]/g;
const NOT_COVERED = /^\[\[\s*not-covered:/i;
const UNFINISHED = /\[\[[^\]]*\]?$/;

/** Partial answer text with each complete `[[…]]` marker as a slot and an unfinished trailing one hidden. */
export function streamingSlots(partial: string): { text: string; raws: string[] } {
  const raws: string[] = [];
  const text = partial.replace(UNFINISHED, "").replace(MARKER, (m) => {
    if (NOT_COVERED.test(m)) return "";
    raws.push(m.slice(2, -2).trim());
    return `\uE000${raws.length - 1}\uE001`;
  });
  return { text, raws };
}

/** The latest value, updated at most once per animation frame. */
function useFrameValue<T>(value: T): T {
  const [shown, setShown] = useState(value);
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(value));
    return () => cancelAnimationFrame(id);
  }, [value]);
  return shown;
}

function StreamingText({ text }: { text: string }) {
  const shown = useFrameValue(text);
  const { text: slotted, raws } = useMemo(() => streamingSlots(shown), [shown]);
  const pending = (i: number) => <PendingCitation raw={raws[i] ?? ""} />;
  return <MarkdownView class="answer streaming" text={slotted} renderSlot={pending} />;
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
      <Steps calls={turn.toolCalls} done={Boolean(turn.answer ?? turn.error)} />
      {turn.answer ? <Answer answer={turn.answer} onElement={onElement} /> : turn.text && <StreamingText text={turn.text} />}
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
