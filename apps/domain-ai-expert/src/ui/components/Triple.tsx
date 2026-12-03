// A triple in notation with its subject, predicate and object offered as elements to look up (FR-16).
// Literals, `a`, and blank-node expressions in parentheses or brackets are not elements.

export type OnElement = (name: string) => void;

const isElement = (token: string): boolean => token !== "a" && /^(<[^>]+>|[\w-]*:[^\s"()[\]]*)$/.test(token);

/** Subject, predicate, object: the object keeps any spaces (literals, expressions). */
export function splitTriple(triple: string): string[] {
  const first = triple.indexOf(" ");
  const second = first < 0 ? -1 : triple.indexOf(" ", first + 1);
  if (second < 0) return [triple];
  return [triple.slice(0, first), triple.slice(first + 1, second), triple.slice(second + 1)];
}

export function TripleText({ triple, onElement }: { triple: string; onElement: OnElement }) {
  return (
    <code class="triple">
      {splitTriple(triple).map((part, i) => (
        <span key={i}>
          {i > 0 && " "}
          {isElement(part) ? (
            <button type="button" class="iri" onClick={() => onElement(part)}>
              {part}
            </button>
          ) : (
            part
          )}
        </span>
      ))}
    </code>
  );
}
