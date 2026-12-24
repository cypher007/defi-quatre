import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { getGetRoomQueryKey, useCreateRoom, useHealthCheck, useJoinRoom } from "@workspace/api-client-react";
import type { GameSession } from "@workspace/api-client-react";
import { TopBar, StageIcon, PigeonSvg } from "@/components/brand";
import { useAccount } from "@/components/account-panel";
import { GAME_IDS } from "@workspace/game-rules";
import { errorMessage, gameInfo, loadRecent, loadSession, loadSettings, readChallenge, saveSession } from "@/lib/game";
import { num, tr } from "@/lib/i18n";
import { ArrowRight, User, Users, DoorOpen, AlertTriangle } from "lucide-react";

export default function Home() {
  const [, navigate] = useLocation();
  const qc = useQueryClient();
  const invited = new URLSearchParams(window.location.search).get("salon")?.toUpperCase() ?? "";
  const [challenge] = useState(() => readChallenge(window.location.search));
  const { account } = useAccount();
  const existingSession = loadSession();
  useEffect(() => { document.title = tr("Qizl — Tournoi arcade entre amis", "Qizl — Arcade tournament with friends"); }, []);
  const [nickname, setNickname] = useState(() => { try { return localStorage.getItem("defi4.nick") ?? ""; } catch { return ""; } });
  const [code, setCode] = useState(invited);
  const [mode, setMode] = useState<"solo" | "create" | null>(null);
  // A signed-in player does not have to type a name.
  useEffect(() => { if (account) setNickname((n) => n || account.username); }, [account]);
  const create = useCreateRoom();
  const join = useJoinRoom();
  const health = useHealthCheck({ query: { queryKey: ["/api/healthz"], retry: 1, refetchInterval: 15000 } });
  const nickOk = nickname.trim().length >= 2 && nickname.trim().length <= 20;
  const codeOk = /^[A-Z0-9]{6}$/.test(code);

  const enter = (s: GameSession) => {
    saveSession({ token: s.token, playerId: s.playerId, code: s.room.code });
    qc.setQueryData(getGetRoomQueryKey(s.room.code, s.token), s.room);
    navigate(`/salon/${s.room.code}`);
  };
  const remember = () => { try { localStorage.setItem("defi4.nick", nickname.trim()); } catch { /* Private browsing can deny storage. */ } };

  const doCreate = (solo: boolean) => {
    if (!nickOk) return;
    remember();
    setMode(solo ? "solo" : "create");
    create.mutate({ data: { nickname: nickname.trim(), solo, settings: challenge?.settings ?? loadSettings(), recent: loadRecent() } }, { onSuccess: enter });
  };
  const doJoin = () => {
    if (!nickOk || !codeOk) return;
    remember();
    join.mutate({ data: { nickname: nickname.trim(), code } }, { onSuccess: enter });
  };

  return (
    <div className="min-h-[100dvh]">
      <TopBar />
      <main className="mx-auto grid max-w-6xl gap-8 px-4 pb-16 pt-4 lg:grid-cols-[1.15fr_1fr] lg:pt-10">
        <section className="rise">
          <p className="font-mono text-sm uppercase tracking-widest text-secondary">{tr("Tournoi d’arcade entre amis", "Arcade tournament with friends")}</p>
          <h1 className="mt-2 font-display text-[clamp(5rem,22vw,9rem)] font-extrabold leading-none text-primary text-3d" data-testid="text-game-title">Qizl</h1>
          <h2 className="mt-2 font-display text-[clamp(1.6rem,5vw,2.75rem)] font-extrabold leading-tight">
            {tr("Quatre jeux.", "Four games.")} <span className="text-primary">{tr("1 seul", "Only 1")}</span> {tr("vainqueur.", "winner.")}
          </h2>
          <p className="mt-5 max-w-lg text-lg text-muted-foreground">
            {tr("Composez votre tournoi : choisissez quatre jeux parmi neuf. Seul ou jusqu’à 10, mêmes défis pour tous.", "Build your tournament: pick four games out of nine. Solo or up to 10 players, same challenges for all.")}
          </p>
          <ul className="mt-4 grid max-w-lg grid-cols-9 gap-1 sm:mt-8 sm:grid-cols-3 sm:gap-3" data-testid="list-games">
            {GAME_IDS.map((g, i) => (
              <li key={g} className="flex flex-col items-center gap-1 text-center sm:rounded-2xl sm:border-2 sm:border-foreground sm:bg-card sm:p-2 sm:shadow-[0_4px_0_hsl(var(--ink))]" style={{ rotate: `${[-2, 1.5, -1, 2, -1.5, 1][i % 6]}deg` }}>
                <StageIcon game={g} size={32} />
                <span className="sr-only font-bold sm:not-sr-only sm:text-sm">{gameInfo(g).name}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="ticket panel-night rise relative self-start p-6" style={{ animationDelay: "100ms" }}>
          <div className="absolute -right-4 -top-8 bob"><PigeonSvg size={72} /></div>
          <label htmlFor="nick" className="font-mono text-xs uppercase tracking-widest">{tr("Votre pseudo", "Your nickname")}</label>
          <div className="mt-2 flex items-center gap-2 well rounded-2xl px-3">
            <User size={18} />
            <input
              id="nick"
              data-testid="input-nickname"
              value={nickname}
              maxLength={20}
              onChange={(e) => setNickname(e.target.value)}
              placeholder={tr("ex. Capucine", "e.g. Amina")}
              className="w-full bg-transparent py-3 font-display text-xl font-bold outline-none"
              autoComplete="nickname"
            />
          </div>
          {!nickOk && nickname.length > 0 && <p className="mt-1 text-sm font-semibold text-accent">{tr("Entre 2 et 20 caractères.", "Between 2 and 20 characters.")}</p>}

          {invited && <p className="mt-4 rounded-xl bg-accent px-3 py-2 text-sm font-semibold text-foreground">{tr(`Invitation reçue pour le salon ${invited}. Choisissez un pseudo et rejoignez.`, `You are invited to room ${invited}. Choose a nickname and join.`)}</p>}
          {!invited && challenge && <div className="mt-4 rounded-xl bg-accent px-3 py-2 text-foreground" data-testid="section-challenge">
            <p className="font-bold">{tr(`${challenge.from} vous défie : ${num(challenge.score)} points à battre !`, `${challenge.from} challenges you: ${num(challenge.score)} points to beat!`)}</p>
            <p className="text-sm">{challenge.settings.games.map((g) => gameInfo(g).short).join(" · ")}</p>
          </div>}

          <div className={`mt-6 grid gap-3 ${invited ? "order-last" : ""}`}>
            {existingSession && <button onClick={() => navigate(`/salon/${existingSession.code}`)} className="btn-arcade bg-accent">
              {tr("Reprendre ma partie", "Back to my game")} <ArrowRight size={18} />
            </button>}
            <button data-testid="button-solo" disabled={!nickOk || create.isPending} onClick={() => doCreate(true)} className="btn-arcade justify-between bg-primary text-primary-foreground">
              <span className="flex items-center gap-2"><User size={18} /> {tr("Jouer en solo", "Play solo")}</span><ArrowRight size={18} />
            </button>
            <button data-testid="button-create" disabled={!nickOk || create.isPending} onClick={() => doCreate(false)} className="btn-arcade justify-between bg-secondary text-secondary-foreground">
              <span className="flex items-center gap-2"><Users size={18} /> {tr("Créer un salon", "Create a room")}</span><ArrowRight size={18} />
            </button>
          </div>
          {create.isError && (
            <div className="mt-3 flex items-start gap-2 rounded-xl border-2 border-destructive bg-card p-3 text-sm text-foreground" role="alert" data-testid="error-create">
              <AlertTriangle size={18} className="shrink-0 text-destructive" />
              <div className="flex-1">
                <p className="font-bold">{tr("La préparation a échoué.", "Something went wrong.")}</p>
                <p>{errorMessage(create.error)}</p>
              </div>
              <button data-testid="button-retry-create" onClick={() => doCreate(mode === "solo")} className="font-bold underline">{tr("Réessayer", "Try again")}</button>
            </div>
          )}

          <div className="my-6 flex items-center gap-3 text-xs uppercase tracking-widest opacity-50"><span className="h-px flex-1 bg-white" />{tr("ou", "or")}<span className="h-px flex-1 bg-white" /></div>

          <form onSubmit={(e) => { e.preventDefault(); doJoin(); }} className="space-y-3 rounded-2xl bg-[#b271bde3] p-4">
            <label htmlFor="code" className="font-mono text-xs uppercase tracking-widest">{tr("Rejoindre un salon", "Join a room")}</label>
            <div className="flex gap-2">
              <input
                id="code"
                data-testid="input-code"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6))}
                placeholder="CODE"
                className="w-full min-w-0 well rounded-2xl px-3 py-3 text-center font-mono text-2xl font-bold tracking-[0.3em] outline-none"
                inputMode="text"
                autoCapitalize="characters"
              />
              <button type="submit" data-testid="button-join" disabled={!nickOk || !codeOk || join.isPending} className="btn-arcade bg-accent">
                <DoorOpen size={18} /> {join.isPending ? "…" : tr("Entrer", "Join")}
              </button>
            </div>
            {join.isError && <p className="rounded-lg bg-card px-2 py-1 text-sm text-destructive" role="alert" data-testid="error-join">{errorMessage(join.error)}</p>}
          </form>

          <p className="mt-6 flex items-center gap-2 font-mono text-[11px] opacity-60" data-testid="status-health">
            <span className={`h-2 w-2 rounded-full ${health.isError ? "bg-destructive" : health.data ? "bg-emerald-400" : "bg-muted-foreground"}`} />
            {health.isError ? tr("Serveur injoignable", "Server unreachable") : health.data ? tr("Serveur en ligne", "Server online") : tr("Connexion au serveur…", "Connecting…")}
          </p>
        </section>
      </main>
    </div>
  );
}
