import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { getGetRoomQueryKey, useCreateRoom, useHealthCheck, useJoinRoom } from "@workspace/api-client-react";
import type { GameSession } from "@workspace/api-client-react";
import { TopBar, StageIcon, PigeonSvg } from "@/components/brand";
import { STAGES, errorMessage, saveSession, loadSession } from "@/lib/game";
import { ArrowRight, User, Users, DoorOpen, AlertTriangle } from "lucide-react";

const LOADING_LINES = [
  "On aiguise les couteaux à fruits…",
  "Le maître du quiz rédige vos 10 questions…",
  "On dresse les assiettes…",
  "On mélange les pièces du puzzle…",
];

export default function Home() {
  const [, navigate] = useLocation();
  const qc = useQueryClient();
  const invited = new URLSearchParams(window.location.search).get("salon")?.toUpperCase() ?? "";
  const existingSession = loadSession();
  useEffect(() => { document.title = "Qizl — Tournoi arcade entre amis"; }, []);
  const [nickname, setNickname] = useState(() => { try { return localStorage.getItem("defi4.nick") ?? ""; } catch { return ""; } });
  const [code, setCode] = useState(invited);
  const [mode, setMode] = useState<"solo" | "create" | null>(null);
  const [line, setLine] = useState(0);
  const create = useCreateRoom();
  const join = useJoinRoom();
  const health = useHealthCheck({ query: { queryKey: ["/api/healthz"], retry: 1, refetchInterval: 15000 } });
  const nickOk = nickname.trim().length >= 2 && nickname.trim().length <= 20;
  const codeOk = /^[A-Z0-9]{6}$/.test(code);

  useEffect(() => {
    if (!create.isPending) return;
    const id = setInterval(() => setLine((l) => (l + 1) % LOADING_LINES.length), 2400);
    return () => clearInterval(id);
  }, [create.isPending]);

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
    create.mutate({ data: { nickname: nickname.trim(), solo } }, { onSuccess: enter });
  };
  const doJoin = () => {
    if (!nickOk || !codeOk) return;
    remember();
    join.mutate({ data: { nickname: nickname.trim(), code } }, { onSuccess: enter });
  };

  if (create.isPending) {
    return (
      <main className="grid min-h-[100dvh] place-items-center p-6 text-center">
        <div className="max-w-md">
          <div className="mx-auto flex w-fit gap-3">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="wobble" style={{ animationDelay: `${i * 0.2}s` }}><StageIcon stage={i} size={54} /></div>
            ))}
          </div>
          <h1 className="mt-6 font-display text-3xl font-extrabold text-3d">Préparation du tournoi</h1>
          <p key={line} className="rise mt-2 text-muted-foreground" data-testid="status-generating">{LOADING_LINES[line]}</p>
          <p className="mt-4 font-mono text-xs opacity-60">Ouverture du salon…</p>
          <div className="mx-auto mt-6 well h-4 w-64 overflow-hidden rounded-full">
            <div className="h-full w-1/3 bg-primary marquee" style={{ animationDuration: "1.6s" }} />
          </div>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-[100dvh]">
      <TopBar />
      <main className="mx-auto grid max-w-6xl gap-8 px-4 pb-16 pt-4 lg:grid-cols-[1.15fr_1fr] lg:pt-10">
        <section className="rise">
          <p className="font-mono text-sm uppercase tracking-widest text-secondary">Tournoi d'arcade entre amis</p>
          <h1 className="mt-2 font-display text-[clamp(6rem,30vw,12rem)] font-extrabold leading-none text-primary text-3d" data-testid="text-game-title">Qizl</h1>
          <h2 className="mt-2 font-display text-[clamp(1.6rem,5vw,2.75rem)] font-extrabold leading-tight">
            Quatre épreuves. <span className="text-primary">1 seul</span> vainqueur.
          </h2>
          <p className="mt-5 max-w-lg text-lg text-muted-foreground">
            Tranchez des fruits, répondez au quiz, devinez l’origine des plats, puis reconstituez le puzzle. Seul ou jusqu'à 10, mêmes défis pour tous.
          </p>
          <div className="mt-8 grid max-w-lg grid-cols-4 gap-3">
            {STAGES.map((s, i) => (
              <div key={i} className="ticket tile-3d flex flex-col items-center gap-1 p-3 text-center" style={{ transform: `rotate(${[-3, 2, -1, 3][i]}deg)` }}>
                <span className="stage-orb"><StageIcon stage={i} size={40} /></span>
                <span className="text-xs font-bold">{s.short}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="ticket panel-night rise relative self-start p-6" style={{ animationDelay: "100ms" }}>
          <div className="absolute -right-4 -top-8 bob"><PigeonSvg size={72} /></div>
          <label htmlFor="nick" className="font-mono text-xs uppercase tracking-widest">Votre pseudo</label>
          <div className="mt-2 flex items-center gap-2 well rounded-2xl px-3">
            <User size={18} />
            <input
              id="nick"
              data-testid="input-nickname"
              value={nickname}
              maxLength={20}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="ex. Capucine"
              className="w-full bg-transparent py-3 font-display text-xl font-bold outline-none"
              autoComplete="nickname"
            />
          </div>
          {!nickOk && nickname.length > 0 && <p className="mt-1 text-sm font-semibold text-accent">Entre 2 et 20 caractères.</p>}

          {invited && <p className="mt-4 rounded-xl bg-accent px-3 py-2 text-sm font-semibold text-foreground">Invitation reçue pour le salon {invited}. Choisissez un pseudo et rejoignez.</p>}

          <div className={`mt-6 grid gap-3 ${invited ? "order-last" : ""}`}>
            {existingSession && <button onClick={() => navigate(`/salon/${existingSession.code}`)} className="btn-arcade bg-accent">
              Reprendre ma partie <ArrowRight size={18} />
            </button>}
            <button data-testid="button-solo" disabled={!nickOk} onClick={() => doCreate(true)} className="btn-arcade justify-between bg-primary text-primary-foreground">
              <span className="flex items-center gap-2"><User size={18} /> Jouer en solo</span><ArrowRight size={18} />
            </button>
            <button data-testid="button-create" disabled={!nickOk} onClick={() => doCreate(false)} className="btn-arcade justify-between bg-secondary text-secondary-foreground">
              <span className="flex items-center gap-2"><Users size={18} /> Créer un salon</span><ArrowRight size={18} />
            </button>
          </div>
          {create.isError && (
            <div className="mt-3 flex items-start gap-2 rounded-xl border-2 border-destructive bg-card p-3 text-sm text-foreground" role="alert" data-testid="error-create">
              <AlertTriangle size={18} className="shrink-0 text-destructive" />
              <div className="flex-1">
                <p className="font-bold">La préparation a échoué.</p>
                <p>{errorMessage(create.error)}</p>
              </div>
              <button data-testid="button-retry-create" onClick={() => doCreate(mode === "solo")} className="font-bold underline">Réessayer</button>
            </div>
          )}

          <div className="my-6 flex items-center gap-3 text-xs uppercase tracking-widest opacity-50"><span className="h-px flex-1 bg-white" />ou<span className="h-px flex-1 bg-white" /></div>

          <form onSubmit={(e) => { e.preventDefault(); doJoin(); }} className="space-y-3 rounded-2xl bg-[#b271bde3] p-4">
            <label htmlFor="code" className="font-mono text-xs uppercase tracking-widest">Rejoindre un salon</label>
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
                <DoorOpen size={18} /> {join.isPending ? "…" : "Entrer"}
              </button>
            </div>
            {join.isError && <p className="rounded-lg bg-card px-2 py-1 text-sm text-destructive" role="alert" data-testid="error-join">{errorMessage(join.error)}</p>}
          </form>

          <p className="mt-6 flex items-center gap-2 font-mono text-[11px] opacity-60" data-testid="status-health">
            <span className={`h-2 w-2 rounded-full ${health.isError ? "bg-destructive" : health.data ? "bg-emerald-400" : "bg-muted-foreground"}`} />
            {health.isError ? "Serveur injoignable" : health.data ? "Serveur en ligne" : "Connexion au serveur…"}
          </p>
        </section>
      </main>
    </div>
  );
}
