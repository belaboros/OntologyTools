// The inconsistency notice with its chains, shown as a banner above the chat (FR-18; spec 0009, FR-11).
// The file summary and the session controls live in the options panel (OptionsPanel.tsx).
import type { SessionSummary } from "../../api/index.ts";
import { ClashView } from "./Chain.tsx";

export function InconsistencyBanner({ summary }: { summary: SessionSummary }) {
  if (summary.inconsistencies.length === 0) return null;
  return (
    <section class="inconsistent" aria-label="The ontology is inconsistent">
      <strong>The ontology is inconsistent.</strong> Answers that depend on these contradictions say so.
      {summary.inconsistencies.map((c, i) => (
        <ClashView key={i} clash={c} />
      ))}
    </section>
  );
}
