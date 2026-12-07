// The "Frame" section of the details panel (spec 0019 FR-1 - FR-4, FR-7): the button that converts the
// selected shape to a frame and back, and the checklist of what can be inside. Native controls, so it
// works with the keyboard alone. The session decides everything it shows.
import type { FramePanel, FramePanelMember } from "../../session/index.ts";

export interface FrameCommands {
  onConvert: (key: string, toFrame: boolean) => void;
  onMember: (choice: { frame: string; member: string; inside: boolean }) => void;
}

function Member({ frame, member, onMember }: { frame: string; member: FramePanelMember } & Pick<FrameCommands, "onMember">) {
  return (
    <li data-key={member.key}>
      <label title={member.key}>
        <input
          type="checkbox"
          checked={member.inside}
          disabled={!member.enabled}
          onChange={(event) => onMember({ frame, member: member.key, inside: event.currentTarget.checked })}
        />
        <span>{`${member.label}: ${member.relations.join(", ")}`}</span>
      </label>
      {member.reason ? <span class="frame-reason">{member.reason}</span> : null}
    </li>
  );
}

export function FrameSection({ panel, onConvert, onMember }: { panel: FramePanel } & FrameCommands) {
  return (
    <section class="frame-section" aria-label="Frame">
      <h3>Frame</h3>
      <button type="button" disabled={!panel.convert.enabled} onClick={() => onConvert(panel.key, !panel.isFrame)}>
        {panel.isFrame ? "Convert to shape" : "Convert to frame"}
      </button>
      {panel.convert.reason ? <p class="frame-reason">{panel.convert.reason}</p> : null}
      {panel.members.length ? (
        <ul class="frame-members">
          {panel.members.map((m) => (
            <Member key={m.key} frame={panel.key} member={m} onMember={onMember} />
          ))}
        </ul>
      ) : null}
    </section>
  );
}
