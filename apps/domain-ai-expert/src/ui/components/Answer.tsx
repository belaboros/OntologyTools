// An answer, rendered as Markdown (spec 0009, FR-1), with its citation chips (stated / inferred /
// unverified, unconfirmed), flags, verdict tables and the not-covered notice (FR-7–FR-11, FR-18).
import { memo } from "preact/compat";
import { useCallback, useMemo } from "preact/hooks";
import type { AnswerEvent, VerdictTableDto } from "../../api/index.ts";
import { MarkdownView, withSlots } from "../../markdown/index.ts";
import { Citation } from "./Citation.tsx";
import type { OnElement } from "./Triple.tsx";

const NOT_COVERED = /\[\[\s*not-covered:[^\]]*\]\]/gi;

/** The answer's Markdown with one slot per citation; the not-covered marker is removed after slotting. */
function AnswerText({ answer, onElement }: { answer: AnswerEvent; onElement: OnElement }) {
  const text = useMemo(() => withSlots(answer.text, answer.citations).replace(NOT_COVERED, ""), [answer]);
  const renderSlot = useCallback((i: number) => {
    const c = answer.citations[i];
    return c ? <Citation citation={c} onElement={onElement} /> : null;
  }, [answer, onElement]);
  return <MarkdownView class="answer" text={text} renderSlot={renderSlot} />;
}

function VerdictTable({ table }: { table: VerdictTableDto }) {
  return (
    <table class="verdicts" aria-label="Verdict">
      <caption>
        Overall: <strong class={`verdict ${table.overall}`}>{table.overall}</strong>
      </caption>
      <thead>
        <tr>
          <th>Part</th>
          <th>Verdict</th>
          <th>Evidence</th>
        </tr>
      </thead>
      <tbody>
        {table.parts.map((p, i) => (
          <tr key={i}>
            <td>
              <code>{p.text}</code>
            </td>
            <td class={`verdict ${p.verdict}`}>{p.verdict}</td>
            <td>
              {p.basis.map((b) => (
                <code key={b}>{b}</code>
              ))}
              {p.note && <span class="note">{p.note}</span>}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Flags({ answer }: { answer: AnswerEvent }) {
  if (!answer.flagged) return null;
  return (
    <div class="flag" role="alert">
      {answer.flags.unverified && <span>This answer contains unverified evidence.</span>}
      {answer.flags.noEvidence && <span> This answer cites no evidence from the ontology.</span>}
    </div>
  );
}

function AnswerView({ answer, onElement }: { answer: AnswerEvent; onElement: OnElement }) {
  return (
    <div class="answer-block">
      <Flags answer={answer} />
      {answer.notice && <p class="notice">{answer.notice}</p>}
      <AnswerText answer={answer} onElement={onElement} />
      {answer.notCovered !== undefined && <p class="not-covered">Not covered by the ontology: {answer.notCovered}</p>}
      {answer.verdicts.map((t, i) => (
        <VerdictTable key={i} table={t} />
      ))}
    </div>
  );
}

/** Memoised: a detail-level change re-renders only the chips (they read DetailContext), not the Markdown. */
export const Answer = memo(AnswerView);
