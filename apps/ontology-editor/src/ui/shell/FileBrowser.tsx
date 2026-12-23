// The in-app file browser (FR-2): folders and *.ttl files under the start folder; it never offers
// a way above it (the server refuses such paths anyway).
import { useEffect, useState } from "preact/hooks";
import type { ListResponse } from "../../api/index.ts";
import type { ApiClient } from "./api-client.ts";

export interface FileBrowserProps {
  client: ApiClient;
  root: string;
  onPick: (path: string) => void;
  onClose?: (() => void) | undefined;
}

const join = (dir: string, name: string) => (dir ? `${dir}/${name}` : name);
const parent = (dir: string) => dir.split("/").slice(0, -1).join("/");

export function FileBrowser({ client, root, onPick, onClose }: FileBrowserProps) {
  const [dir, setDir] = useState("");
  const [listing, setListing] = useState<ListResponse | undefined>(undefined);
  const [error, setError] = useState<string | undefined>(undefined);
  useEffect(() => {
    let live = true;
    client
      .list(dir)
      .then((l) => live && (setListing(l), setError(undefined)))
      .catch((e: unknown) => live && setError(String(e)));
    return () => {
      live = false;
    };
  }, [client, dir]);
  return (
    <div class="file-browser" role="dialog" aria-label="Open an ontology">
      <header>
        <strong>
          {root}/{dir}
        </strong>
        {onClose ? (
          <button type="button" onClick={onClose}>
            Close
          </button>
        ) : null}
      </header>
      {error ? <p class="error">{error}</p> : null}
      <ul>
        {dir ? (
          <li class="dir up" onClick={() => setDir(parent(dir))}>
            ../
          </li>
        ) : null}
        {listing?.entries.map((entry) =>
          entry.kind === "dir" ? (
            <li key={entry.name} class="dir" onClick={() => setDir(join(dir, entry.name))}>
              {entry.name}/
            </li>
          ) : (
            <li key={entry.name} class="ttl" onClick={() => onPick(join(dir, entry.name))}>
              {entry.name}
            </li>
          ),
        )}
      </ul>
    </div>
  );
}
