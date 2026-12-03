// The conversation: turns, the question box, and the element side panel.
import { useState } from "preact/hooks";
import type { ElementView, SessionSummary } from "../../api/index.ts";
import type { ApiClient } from "../client.ts";
import { applyEvent, newTurn, type Turn } from "../turns.ts";
import { Summary, Toolbar, type Settings } from "./Session.tsx";
import { SidePanel } from "./SidePanel.tsx";
import { TurnView } from "./TurnView.tsx";

interface Panel {
  name: string;
  view: ElementView | undefined | null;
}

function useTurns(client: ApiClient) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const run = async (turn: Turn) => {
    setBusy(true);
    const update = (next: (t: Turn) => Turn) => setTurns((all) => all.map((t) => (t.id === turn.id ? next(t) : t)));
    setTurns((all) => [...all.filter((t) => t.id !== turn.id), turn]);
    try {
      await client.chat(turn.request, (event) => update((t) => applyEvent(t, event)));
    } finally {
      setBusy(false);
    }
  };
  return { turns, setTurns, busy, run };
}

function QuestionBox({ busy, onAsk }: { busy: boolean; onAsk: (text: string) => void }) {
  const [text, setText] = useState("");
  const submit = (e: Event) => {
    e.preventDefault();
    if (!text.trim() || busy) return;
    onAsk(text.trim());
    setText("");
  };
  return (
    <form class="ask" onSubmit={submit}>
      <textarea aria-label="Your question" value={text} onInput={(e) => setText((e.target as HTMLTextAreaElement).value)} placeholder="Ask about the ontology, or give a statement to check" />
      <button type="submit" disabled={busy}>
        Ask
      </button>
    </form>
  );
}

export function Chat({ client, summary, onChange }: { client: ApiClient; summary: SessionSummary; onChange: () => void }) {
  const [settings, setSettings] = useState<Settings>({ level: 3, showTechnical: false });
  const [panel, setPanel] = useState<Panel | undefined>();
  const [nextId, setNextId] = useState(1);
  const { turns, setTurns, busy, run } = useTurns(client);
  const showElement = (name: string) => {
    setPanel({ name, view: null });
    void client.element(name).then((view) => setPanel({ name, view }));
  };
  const ask = (message: string) => {
    setNextId(nextId + 1);
    void run(newTurn(nextId, { message, ...settings }));
  };
  const reset = () => {
    setTurns([]);
    void client.newConversation();
  };
  return (
    <div class="chat-layout">
      <main class="chat">
        <Summary summary={summary} onChange={onChange} />
        <Toolbar settings={settings} onSettings={setSettings} onNew={reset} exportUrl={client.exportUrl} />
        {turns.map((t) => (
          <TurnView key={t.id} turn={t} onElement={showElement} onRetry={() => void run(newTurn(t.id, t.request))} />
        ))}
        <QuestionBox busy={busy} onAsk={ask} />
      </main>
      {panel && <SidePanel name={panel.name} view={panel.view} onElement={showElement} onClose={() => setPanel(undefined)} />}
    </div>
  );
}
