// The legend (spec 0009, FR-8): one line each for the three citation colours, the grey steps chip and
// the ⚠ mark. Open on a first visit; its open/closed state is a stored setting.

export function Legend({ open, onToggle }: { open: boolean; onToggle: (open: boolean) => void }) {
  const toggled = (e: Event) => {
    const now = (e.currentTarget as HTMLDetailsElement).open;
    if (now !== open) onToggle(now);
  };
  return (
    <details class="legend" data-testid="legend" open={open} onToggle={toggled}>
      <summary>Legend</summary>
      <ul>
        <li>
          <span class="chip stated">▸</span> <strong>stated</strong> (green): written in the ontology file as cited.
        </li>
        <li>
          <span class="chip inferred">▸</span> <strong>inferred</strong> (blue): derived by the reasoner; open the chip for its chain.
        </li>
        <li>
          <span class="chip unverified">▸</span> <strong>unverified</strong> (red): neither stated nor inferred; do not rely on it.
        </li>
        <li>
          <span class="steps-sample">N steps</span> <strong>steps</strong> (grey): the searches and look-ups the expert made for the answer.
        </li>
        <li>
          <span class="warn-mark">⚠</span> <strong>warning</strong>: the citation is unconfirmed, or depends on the inconsistency; hover the mark to see which.
        </li>
      </ul>
    </details>
  );
}
