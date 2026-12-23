// The split button "Layout Edges" (spec 0028): the button routes all arrows with the chosen algorithm, "▾" opens
// the list of algorithms, and choosing one routes the arrows with it at once. It works as the one in DiagramLayout.
import type { RoutingAlgorithm } from "../diagram/index.ts";
import { RadioEntry, SplitButton, SplitMenu } from "./SplitButton.tsx";

export interface LayoutEdgesButtonProps {
  algorithms: readonly RoutingAlgorithm[];
  /** Id of the chosen algorithm. */
  algorithm: string;
  disabled: boolean;
  onLayout: (algorithm: string) => void;
}

export function LayoutEdgesButton({ algorithms, algorithm, disabled, onLayout }: LayoutEdgesButtonProps) {
  const chosen = algorithms.find(({ id }) => id === algorithm)?.name ?? algorithm;
  return (
    <SplitButton label="Layout Edges" title={`Route all arrows: ${chosen}`} disabled={disabled} onPress={() => onLayout(algorithm)} menuLabel="Choose the algorithm">
      {(close) => (
        <SplitMenu label="Algorithms">
          {algorithms.map(({ id, name }) => (
            <RadioEntry
              key={id}
              label={name}
              checked={id === algorithm}
              onChoose={() => {
                close();
                onLayout(id);
              }}
            />
          ))}
        </SplitMenu>
      )}
    </SplitButton>
  );
}
