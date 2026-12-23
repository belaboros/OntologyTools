// @vitest-environment jsdom
// Spec 0019 FR-1, FR-3: the frame section of the details panel.
import { cleanup, fireEvent, render } from "@testing-library/preact";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { FramePanel } from "../../../src/session/index.ts";
import { FrameSection } from "../../../src/ui/shell/FrameSection.tsx";

afterEach(cleanup);

function show(panel: Partial<FramePanel>) {
  const commands = { onConvert: vi.fn(), onMember: vi.fn() };
  const { container } = render(<FrameSection panel={{ key: "A", isFrame: false, convert: { enabled: true }, members: [], ...panel }} {...commands} />);
  return { container, button: container.querySelector("button")!, ...commands };
}

describe("FrameSection", () => {
  it("AC-1 no link: disabled with the reason", () => {
    const { container, button } = show({ convert: { enabled: false, reason: "No other shape has a link to A at this level." } });
    expect(button.textContent).toBe("Convert to frame");
    expect(button.disabled).toBe(true);
    expect(container.textContent).toContain("No other shape has a link to A at this level.");
  });

  it("converts to a frame and back", () => {
    const shape = show({});
    fireEvent.click(shape.button);
    expect(shape.onConvert).toHaveBeenCalledWith("A", true);
    cleanup();
    const frame = show({ isFrame: true });
    expect(frame.button.textContent).toBe("Convert to shape");
    fireEvent.click(frame.button);
    expect(frame.onConvert).toHaveBeenCalledWith("A", false);
  });

  it("a checklist with relations and reasons", () => {
    const { container, onMember } = show({
      isFrame: true,
      members: [
        { key: "B", label: "B", relations: ["subclass", "← makes"], inside: false, enabled: true },
        { key: "C", label: "C", relations: ["subclass"], inside: true, enabled: false, reason: "Defined at level 2 (basic)." },
      ],
    });
    const items = [...container.querySelectorAll("li")];
    expect(items.map((li) => li.textContent)).toEqual(["B: subclass, ← makes", "C: subclassDefined at level 2 (basic)."]);
    const [b, c] = items.map((li) => li.querySelector("input")!);
    expect([b!.checked, b!.disabled, c!.checked, c!.disabled]).toEqual([false, false, true, true]);
    fireEvent.click(b!);
    expect(onMember).toHaveBeenCalledWith({ frame: "A", member: "B", inside: true });
  });
});
