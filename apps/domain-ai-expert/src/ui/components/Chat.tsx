// A loaded session (spec 0009, FR-10–FR-14): the options panel, the conversation with the question box,
// and the element panel, in the three-column layout. Holds the view settings (loaded from and saved to
// the browser) and the citation detail level.
import { useCallback, useMemo, useState } from "preact/hooks";
import type { ElementView, SessionSummary } from "../../api/index.ts";
import type { ApiClient } from "../client.ts";
import { DetailContext } from "../detail.ts";
import { browserStorage, loadSettings, saveSettings, type DetailLevel, type Settings } from "../settings.ts";
import { applyEvent, newTurn, type Turn } from "../turns.ts";
import { Layout } from "./Layout.tsx";
import { OptionsPanel } from "./OptionsPanel.tsx";
import { InconsistencyBanner } from "./Session.tsx";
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

/** The view settings, saved to localStorage on every change; the detail level also bumps the generation. */
function useSettings() {
  const [settings, setSettings] = useState<Settings>(() => loadSettings(browserStorage()));
  const [generation, setGeneration] = useState(0);
  const update = (change: Partial<Settings>) =>
    setSettings((s) => {
      const next = { ...s, ...change };
      saveSettings(browserStorage(), next);
      return next;
    });
  const setDetail = (detailLevel: DetailLevel) => {
    update({ detailLevel });
    setGeneration((g) => g + 1);
  };
  const detail = useMemo(() => ({ level: settings.detailLevel, generation }), [settings.detailLevel, generation]);
  return { settings, update, setDetail, detail };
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
  const { settings, update, setDetail, detail } = useSettings();
  const [panel, setPanel] = useState<Panel | undefined>();
  const [nextId, setNextId] = useState(1);
  const { turns, setTurns, busy, run } = useTurns(client);
  // Stable, so a settings change does not re-render the answers (memoised in Answer.tsx), only the chips.
  const showElement = useCallback(
    (name: string) => {
      setPanel({ name, view: null });
      void client.element(name).then((view) => setPanel((p) => (p?.name === name ? { name, view } : p)));
    },
    [client],
  );
  const ask = (message: string) => {
    setNextId(nextId + 1);
    void run(newTurn(nextId, { message, level: settings.teacherLevel, showTechnical: settings.showTechnical }));
  };
  const reset = () => {
    setTurns([]);
    setPanel(undefined);
    void client.newConversation();
  };
  const options = <OptionsPanel summary={summary} settings={settings} onSettings={update} onDetail={setDetail} onChangeFile={onChange} onNew={reset} exportUrl={client.exportUrl} />;
  const element = panel && <SidePanel name={panel.name} view={panel.view} onElement={showElement} onClose={() => setPanel(undefined)} />;
  const chat = (
    <>
      <main class="chat">
        <InconsistencyBanner summary={summary} />
        {turns.map((t) => (
          <TurnView key={t.id} turn={t} onElement={showElement} onRetry={() => void run(newTurn(t.id, t.request))} />
        ))}
      </main>
      <QuestionBox busy={busy} onAsk={ask} />
    </>
  );
  return (
    <DetailContext.Provider value={detail}>
      <Layout options={settings.options} element={settings.element} onPanels={(o, e) => update({ options: o, element: e })} optionsPanel={options} chat={chat} elementPanel={element} />
    </DetailContext.Provider>
  );
}
