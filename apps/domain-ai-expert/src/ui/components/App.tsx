// The app: pick a file (or open the one from the command line), then chat about it.
import { useEffect, useState } from "preact/hooks";
import type { FilesResponse, SessionSummary } from "../../api/index.ts";
import type { ApiClient } from "../client.ts";
import { Chat } from "./Chat.tsx";
import { LoadError, Picker } from "./Picker.tsx";

type View = { kind: "loading" } | { kind: "pick"; error?: { file: string; error: string; line?: number | undefined } } | { kind: "chat"; summary: SessionSummary };

export function App({ client }: { client: ApiClient }) {
  const [files, setFiles] = useState<FilesResponse | undefined>();
  const [view, setView] = useState<View>({ kind: "loading" });
  const [failure, setFailure] = useState<string | undefined>();
  const open = async (file: string) => {
    setView({ kind: "loading" });
    const result = await client.open(file);
    setView(result.ok ? { kind: "chat", summary: result.summary } : { kind: "pick", error: { file, error: result.error, line: result.line } });
  };
  useEffect(() => {
    client.files().then(
      (list) => {
        setFiles(list);
        if (list.initial) void open(list.initial);
        else setView({ kind: "pick" });
      },
      (error: unknown) => setFailure(error instanceof Error ? error.message : String(error)),
    );
  }, [client]);
  if (failure) return <p role="alert">The app's server could not be reached: {failure}</p>;
  if (view.kind === "chat") return <Chat client={client} summary={view.summary} onChange={() => setView({ kind: "pick" })} />;
  if (view.kind === "loading" || !files) return <p class="loading">Loading…</p>;
  return (
    <div class="start">
      <h1>Domain AI expert</h1>
      {view.error && <LoadError {...view.error} />}
      <Picker files={files} onOpen={(f) => void open(f)} />
    </div>
  );
}
