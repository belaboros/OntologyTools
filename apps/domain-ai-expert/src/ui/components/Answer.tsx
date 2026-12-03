// An answer with its citation chips (stated / inferred / unverified, unconfirmed), flags, verdict
// tables and the not-covered notice (FR-7–FR-11, FR-18).
import type { AnswerEvent, CitationDto, VerdictTableDto } from "../../api/index.ts";
import { ChainView } from "./Chain.tsx";
import { TripleText, type OnElement } from "./Triple.tsx";

const NOT_COVERED = /\[\[\s*not-covered:[^\]]*\]\]/gi;
const STATUS_LABEL = { stated: "stated", inferred: "inferred", unverified: "unverified" } as const;

function Badges({ citation }: { citation: CitationDto }) {
  return (
    <>
      <span class="status">{STATUS_LABEL[citation.status]}</span>
      {citation.unconfirmed && <span class="badge">unconfirmed</span>}
      {citation.dependsOnInconsistency && <span class="badge warn">depends on the inconsistency</span>}
    </>
  );
}

function Chip({ citation, onElement }: { citation: CitationDto; onElement: OnElement }) {
  const triple = <TripleText triple={citation.triple ?? citation.raw} onElement={onElement} />;
  return (
    <span class={`chip ${citation.status}`} data-testid="chip" data-status={citation.status}>
      {citation.chain ? (
        <details>
          <summary>
            {triple} <Badges citation={citation} />
          </summary>
          <ChainView chain={citation.chain} />
        </details>
      ) : (
        <>
          {triple} <Badges citation={citation} />
        </>
      )}
    </span>
  );
}

function AnswerText({ answer, onElement }: { answer: AnswerEvent; onElement: OnElement }) {
  const parts = [];
  let at = 0;
  for (const c of [...answer.citations].sort((a, b) => a.start - b.start)) {
    parts.push(answer.text.slice(at, c.start).replace(NOT_COVERED, ""));
    parts.push(<Chip key={c.start} citation={c} onElement={onElement} />);
    at = c.end;
  }
  parts.push(answer.text.slice(at).replace(NOT_COVERED, ""));
  return <p class="answer">{parts}</p>;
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

export function Answer({ answer, onElement }: { answer: AnswerEvent; onElement: OnElement }) {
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
