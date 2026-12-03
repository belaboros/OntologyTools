// The file picker (FR-1) and the load error with its line (FR-2).
import type { FilesResponse } from "../../api/index.ts";

export function Picker({ files, onOpen }: { files: FilesResponse; onOpen: (path: string) => void }) {
  return (
    <section class="picker" aria-label="Choose an ontology">
      <h2>Choose an ontology in {files.root}</h2>
      {files.files.length === 0 && <p>No .ttl files were found under the start folder.</p>}
      <ul>
        {files.files.map((f) => (
          <li key={f}>
            <button type="button" onClick={() => onOpen(f)}>
              {f}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function LoadError({ file, error, line }: { file: string; error: string; line?: number | undefined }) {
  return (
    <div class="load-error" role="alert">
      <strong>{file} could not be loaded</strong>
      {line !== undefined && <span> (line {line})</span>}: {error}
    </div>
  );
}
