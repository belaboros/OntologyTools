// The "Connection points" section of the details panel (spec 0023 FR-9): the button that makes both ends of the
// selected arrow automatic again. The session decides whether it is enabled.
import type { ConnectionPanel } from "../../session/index.ts";

export interface ConnectionSectionProps {
  panel: ConnectionPanel;
  onReset: (key: string) => void;
}

export function ConnectionSection({ panel, onReset }: ConnectionSectionProps) {
  return (
    <section class="connection-section" aria-label="Connection points">
      <h3>Connection points</h3>
      <button type="button" disabled={!panel.canReset} onClick={() => onReset(panel.key)}>
        Reset connection points
      </button>
    </section>
  );
}
