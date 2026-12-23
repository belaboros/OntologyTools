// The split button "Layout Nodes" (spec 0030): the button places all shapes and routes the arrows with right angles,
// "▾" opens the list of its options, which stays open so that several can be chosen.
import { NODE_LAYOUT_CHOICES, type NodeLayoutOptions } from "../diagram/index.ts";
import { RadioEntry, SplitButton, SplitMenu } from "./SplitButton.tsx";

const OPTIONS = "Layout Nodes: options";

export interface LayoutNodesButtonProps {
  options: NodeLayoutOptions;
  disabled: boolean;
  onOptions: (options: NodeLayoutOptions) => void;
  onLayout: () => void;
}

export function LayoutNodesButton({ options, disabled, onOptions, onLayout }: LayoutNodesButtonProps) {
  return (
    <SplitButton label="Layout Nodes" title="Place all shapes, with right-angled arrows" disabled={disabled} onPress={onLayout} menuLabel={OPTIONS}>
      {() => (
        <SplitMenu label={OPTIONS}>
          {NODE_LAYOUT_CHOICES.map(({ key, label, choices }) => (
            <div key={key} role="group" aria-label={label}>
              <div class="heading" aria-hidden="true">
                {label}
              </div>
              {choices.map((choice) => (
                <RadioEntry key={choice.value} label={choice.label} checked={options[key] === choice.value} onChoose={() => onOptions({ ...options, [key]: choice.value })} />
              ))}
            </div>
          ))}
        </SplitMenu>
      )}
    </SplitButton>
  );
}
