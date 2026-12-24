import { useEffect, useRef, useState } from "react";
import type { GameRoom } from "@workspace/api-client-react";
import { GAME_IDS, ROOM_GAMES, type GameId, type Settings } from "@workspace/game-rules";
import { StageIcon } from "@/components/brand";
import { gameInfo, levelName, saveSettings, seconds } from "@/lib/game";
import { getLang, tr } from "@/lib/i18n";
import { sfx } from "@/lib/sound";
import type { Act } from "@/hooks/use-game-room";
import { Dices } from "lucide-react";

const PRESETS: { id: string; label: () => string; settings: () => Partial<Settings> }[] = [
  { id: "classic", label: () => tr("Classique", "Classic"), settings: () => ({ games: ["fruits", "quiz", "dishes", "puzzle"], edition: "world" }) },
  { id: "africtivistes", label: () => "AfricTivistes", settings: () => ({ games: ["citizen", "flags", "dishes", "puzzle"], edition: "africa" }) },
  { id: "surprise", label: () => "Surprise", settings: () => ({ games: [...GAME_IDS].map((g) => [Math.random(), g] as const).sort((a, b) => a[0] - b[0]).slice(0, ROOM_GAMES).map(([, g]) => g) }) },
];

function Segmented<T extends string>({ label, value, options, onChange, testId }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void; testId: string }) {
  return (
    <fieldset>
      <legend className="mb-1 text-sm font-bold">{label}</legend>
      <div className="flex overflow-hidden rounded-xl border-2 border-foreground">
        {options.map(([v, text]) => (
          <button key={v} type="button" data-testid={`${testId}-${v}`} aria-pressed={v === value} onClick={() => v !== value && onChange(v)}
            className={`focus-ring min-h-11 flex-1 px-2 text-sm font-bold ${v === value ? "bg-secondary text-secondary-foreground" : "bg-card hover:bg-muted"}`}>{text}</button>
        ))}
      </div>
    </fieldset>
  );
}

/** The host composes the tournament; the others follow the choice live. `onPending` blocks the start until four games are chosen. */
export function GamePicker({ room, isHost, act, onPending }: { room: GameRoom; isHost: boolean; act: Act; onPending: (pending: boolean) => void }) {
  const saved = room.settings as Settings;
  // What the host sees changes at once; the server follows, one change after the other.
  const [settings, setSettings] = useState(saved);
  const [draft, setDraft] = useState<GameId[]>(saved.games);
  const [hint, setHint] = useState("");
  const [saving, setSaving] = useState(0);
  const latest = useRef(saved), queue = useRef<Promise<unknown>>(Promise.resolve());
  const savedKey = JSON.stringify(saved);
  useEffect(() => { if (!saving) { latest.current = saved; setSettings(saved); } }, [savedKey, saving]);
  // An unfinished choice survives a change of level or language.
  useEffect(() => { if (!saving) setDraft(saved.games); }, [saved.games.join()]);
  useEffect(() => onPending(draft.length !== ROOM_GAMES || saving > 0), [draft.length, saving, onPending]);

  const save = (change: Partial<Settings>) => {
    const next = { ...latest.current, ...change };
    latest.current = next;
    setSettings(next);
    setSaving((n) => n + 1);
    queue.current = queue.current.then(async () => {
      if (await act({ action: "configure", settings: next })) saveSettings(next); else setDraft(saved.games);
      setSaving((n) => n - 1);
    });
  };
  const toggle = (id: GameId) => {
    setHint("");
    if (draft.includes(id)) { sfx.drop(); setDraft(draft.filter((g) => g !== id)); return; }
    if (draft.length === ROOM_GAMES) { setHint(tr("Retirez d’abord un des quatre jeux choisis.", "First remove one of the four chosen games.")); return; }
    const games = [...draft, id];
    sfx.lift();
    setDraft(games);
    if (games.length === ROOM_GAMES && games.join() !== settings.games.join()) save({ games });
  };
  const missing = ROOM_GAMES - draft.length, total = settings.games.reduce((sum, g) => sum + seconds(g, settings) + 12, 0);

  if (!isHost) return (
    <section className="ticket rise p-5 sm:p-6" style={{ animationDelay: "60ms" }} data-testid="section-games">
      <h2 className="font-display text-2xl font-extrabold">{tr("Le programme", "The line-up")}</h2>
      <p className="text-sm text-muted-foreground">{tr("L’hôte choisit les jeux et le niveau.", "The host picks the games and the level.")}</p>
      <ol className="mt-4 space-y-3">
        {settings.games.map((g, i) => { const info = gameInfo(g, settings); return (
          <li key={g} className="flex items-center gap-3"><span className="shrink-0"><StageIcon game={g} size={36} /></span><div><p className="font-bold">{i + 1}. {info.name}</p><p className="text-sm text-muted-foreground">{info.tagline}</p></div></li>
        ); })}
      </ol>
      <p className="mt-4 flex flex-wrap gap-2 text-sm font-semibold">
        {[levelName(settings.difficulty), settings.edition === "africa" ? tr("Édition Afrique", "Africa edition") : "", settings.relaxed ? tr("Mode tranquille", "Relaxed mode") : ""].filter(Boolean).map((t) => <span key={t} className="rounded-full bg-muted px-3 py-1">{t}</span>)}
      </p>
    </section>
  );

  return (
    <section className="ticket rise p-4 sm:p-6" style={{ animationDelay: "60ms" }} data-testid="section-games">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 className="font-display text-2xl font-extrabold">{tr("Choisissez 4 jeux", "Pick 4 games")}</h2>
        <span className="font-mono text-xs opacity-70">≈ {Math.max(1, Math.round(total / 60))} min</span>
      </div>
      <p className={`min-h-5 text-sm ${missing || hint ? "font-semibold text-primary" : "text-muted-foreground"}`} role="status" data-testid="status-picker">
        {hint || (missing ? tr(`Encore ${missing} jeu${missing > 1 ? "x" : ""} à choisir.`, `${missing} more game${missing > 1 ? "s" : ""} to pick.`) : tr("Touchez un jeu pour le retirer ou l’ajouter. Le numéro donne l’ordre.", "Tap a game to remove or add it. The number shows the order."))}
      </p>
      <div className="mt-3 grid grid-cols-3 gap-2 sm:gap-3">
        {GAME_IDS.map((g) => {
          const info = gameInfo(g, settings), at = draft.indexOf(g);
          return (
            <button key={g} type="button" data-testid={`game-${g}`} aria-pressed={at >= 0} title={info.tagline} onClick={() => toggle(g)}
              className={`focus-ring relative flex min-w-0 flex-col items-center gap-1 rounded-2xl border-[2.5px] p-2 text-center transition-transform active:scale-95 ${at >= 0 ? "border-foreground bg-accent shadow-[0_4px_0_hsl(var(--ink))]" : "border-foreground/25 bg-card opacity-75 hover:opacity-100"}`}>
              {at >= 0 && <span className="absolute -left-1.5 -top-1.5 grid h-7 w-7 place-items-center rounded-full border-2 border-foreground bg-foreground font-mono text-sm font-bold text-background">{at + 1}</span>}
              <StageIcon game={g} size={38} />
              <span className="text-xs font-bold leading-tight sm:text-sm">{info.name}</span>
            </button>
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {PRESETS.map((p) => (
          <button key={p.id} type="button" data-testid={`preset-${p.id}`} onClick={() => { setHint(""); const change = p.settings(); if (change.games) setDraft(change.games); save(change); }}
            className="focus-ring flex min-h-10 items-center gap-1 rounded-full border-2 border-foreground bg-card px-3 text-sm font-bold hover:bg-muted">{p.id === "surprise" && <Dices size={16} />}{p.label()}</button>
        ))}
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Segmented testId="level" label={tr("Niveau", "Level")} value={settings.difficulty} onChange={(difficulty) => save({ difficulty })} options={(["easy", "normal", "hard"] as const).map((d) => [d, levelName(d)])} />
        <Segmented testId="edition" label={tr("Contenus", "Content")} value={settings.edition} onChange={(edition) => save({ edition })} options={[["world", tr("Monde", "World")], ["africa", tr("Afrique", "Africa")]]} />
        <Segmented testId="lang" label={tr("Langue des questions", "Question language")} value={settings.lang} onChange={(lang) => save({ lang })} options={getLang() === "en" ? [["en", "English"], ["fr", "Français"]] : [["fr", "Français"], ["en", "English"]]} />
        <label className="flex min-h-11 cursor-pointer items-center gap-3 self-end rounded-xl border-2 border-foreground bg-card px-3 py-1.5">
          <input type="checkbox" data-testid="toggle-relaxed" checked={settings.relaxed} onChange={(e) => save({ relaxed: e.target.checked })} className="h-5 w-5 shrink-0 accent-[hsl(var(--secondary))]" />
          <span className="text-sm leading-tight"><b>{tr("Mode tranquille", "Relaxed mode")}</b><br />{tr("50 % de temps en plus pour tous", "50% more time for everyone")}</span>
        </label>
      </div>
    </section>
  );
}
