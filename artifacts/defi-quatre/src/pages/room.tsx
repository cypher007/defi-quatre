import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useParams } from "wouter";
import { useClock, useGameRoom, useWakeLock } from "@/hooks/use-game-room";
import { TopBar } from "@/components/brand";
import { Hud, MiniScoreboard } from "@/components/scoreboard";
import { Countdown, FinalResults, Lobby, StageResults } from "@/components/phases";
import { FruitStage } from "@/components/stages/fruit-stage";
import { QuizStage } from "@/components/stages/quiz-stage";
import { DishStage } from "@/components/stages/dish-stage";
import { preloadFruits } from "@/components/stages/fruit-engine";
import { PuzzleStage } from "@/components/stages/puzzle-stage";
import { STAGES, assetUrl, clearSession, errorMessage, errorStatus } from "@/lib/game";
import { sfx, setAudioScene } from "@/lib/sound";
import type { AudioScene } from "@/lib/music";
import { AlertTriangle, RefreshCw, WifiOff } from "lucide-react";

export default function RoomPage() {
  const params = useParams<{ code: string }>();
  const code = (params.code ?? "").toUpperCase();
  useEffect(() => { document.title = `Salon ${code} — Défi Quatre`; }, [code]);
  const [, navigate] = useLocation();
  const { session, query, act, getNow } = useGameRoom(code);
  const data = query.data;
  // The round opens on the shared clock, without waiting for the next reply.
  const begun = useClock(getNow, (now) => data?.phase === "countdown" && now >= data.startsAt);
  // Leave the finished picture on screen for a moment before the ranking.
  const puzzleDone = data?.phase === "results" && data.stage === 3 && !!data.players.find((p) => p.id === session?.playerId)?.solved;
  const sawPuzzle = useRef(false);
  const [admired, setAdmired] = useState(false);
  useEffect(() => {
    if (data?.phase === "playing") { sawPuzzle.current = data.stage === 3; setAdmired(false); }
    if (!puzzleDone) return;
    const id = setTimeout(() => setAdmired(true), 2200);
    return () => clearTimeout(id);
  }, [data?.phase, data?.stage, puzzleDone]);
  const admiring = puzzleDone && sawPuzzle.current && !admired;
  const room = data && (begun || admiring) ? { ...data, phase: "playing" as const } : data;
  const inRound = room?.phase === "playing" || room?.phase === "countdown";
  useWakeLock(inRound);
  const [pendingFruit, setPendingFruit] = useState(0);
  useEffect(preloadFruits, []);
  const me = room?.players.find((p) => p.id === session?.playerId);

  useEffect(() => {
    if (!session) navigate(`/?salon=${code}`, { replace: true });
  }, [session, code, navigate]);

  const lastPhase = useRef("");
  useEffect(() => {
    if (room && room.phase === "playing" && lastPhase.current === "countdown") sfx.go();
    if (room && room.phase === "countdown" && lastPhase.current !== "countdown") sfx.transition();
    if (room) lastPhase.current = room.phase;
  }, [room?.phase]);
  useEffect(() => {
    if (!room) return;
    const stages: AudioScene[] = ["fruits", "quiz", "dishes", "puzzle"];
    setAudioScene(room.phase === "playing" ? stages[room.stage] : room.phase === "finished" ? "final" : room.phase);
  }, [room?.stage, room?.phase]);
  useEffect(() => () => setAudioScene("lobby"), []);
  // Load the photos ahead of time: each dish only stays 5 seconds.
  const photos = room && [...room.dishes.map((d) => d.image), room.puzzle.image].join("|");
  useEffect(() => {
    photos?.split("|").forEach((path) => {
      const image = new Image();
      image.src = assetUrl(path);
      void image.decode?.().catch(() => {});
    });
  }, [photos]);

  const leave = async () => {
    await act({ action: "leave" });
    clearSession();
    navigate("/");
  };

  const status = errorStatus(query.error);
  const fatal = query.isError && (status === 404 || status === 403 || status === 401);

  if (!session) return null;

  if (fatal) {
    return (
      <Shell>
        <div className="ticket mx-auto max-w-md p-6 text-center">
          <AlertTriangle className="mx-auto text-destructive" size={40} />
          <h2 className="mt-3 font-display text-2xl font-extrabold">Salon introuvable</h2>
          <p className="mt-2 text-muted-foreground">{errorMessage(query.error)}. Le salon a peut-être expiré.</p>
          <button data-testid="button-back-home" onClick={() => { clearSession(); navigate("/"); }} className="btn-arcade mt-5 bg-primary text-primary-foreground">Retour à l'accueil</button>
        </div>
      </Shell>
    );
  }

  if (!room) {
    return (
      <Shell>
        {query.isError ? (
          <div className="ticket mx-auto max-w-md p-6 text-center" role="alert">
            <WifiOff className="mx-auto" size={36} />
            <h2 className="mt-3 font-display text-2xl font-extrabold">Connexion impossible</h2>
            <p className="mt-2 text-muted-foreground">{errorMessage(query.error)}</p>
            <button data-testid="button-retry-room" onClick={() => query.refetch()} className="btn-arcade mt-5 bg-accent"><RefreshCw size={16} /> Réessayer</button>
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="ticket h-80 animate-pulse bg-muted" />
            <div className="ticket h-80 animate-pulse bg-muted" />
          </div>
        )}
      </Shell>
    );
  }

  if (!me) {
    return (
      <Shell>
        <div className="ticket mx-auto max-w-md p-6 text-center">
          <h2 className="font-display text-2xl font-extrabold">Vous n'êtes plus dans ce salon</h2>
          <button data-testid="button-rejoin" onClick={() => { clearSession(); navigate(`/?salon=${code}`); }} className="btn-arcade mt-5 bg-primary text-primary-foreground">Rejoindre à nouveau</button>
        </div>
      </Shell>
    );
  }

  const reconnecting = query.isError;
  const banner = reconnecting && (
        <div className="mx-3 mt-2 flex items-center gap-2 rounded-full border-2 border-foreground bg-accent px-4 py-2 text-sm font-semibold" role="status" data-testid="status-reconnecting">
          <WifiOff size={16} /> Reconnexion au serveur… les actions peuvent échouer.
        </div>
      );

  if (room.phase === "countdown") return <Countdown room={room} getNow={getNow} />;
  if (room.phase === "playing") {
    const score = (me.scores[room.stage] ?? 0) + (room.stage === 0 ? pendingFruit : 0);
    return (
      <div className={`arena ${room.stage === 0 ? "arena-wood" : ""}`}>
        <Hud room={room} meId={me.id} score={score} total={me.total} getNow={getNow} overlay={room.stage === 0} />
        {banner}
        <main key={room.stage} className="flex min-h-0 flex-1 flex-col">
          {room.stage === 0 && <FruitStage room={room} act={act} getNow={getNow} onLocalScore={setPendingFruit} />}
          {room.stage === 1 && <QuizStage room={room} me={me} act={act} getNow={getNow} />}
          {room.stage === 2 && <DishStage room={room} me={me} act={act} getNow={getNow} />}
          {room.stage === 3 && <PuzzleStage room={room} me={me} act={act} getNow={getNow} />}
        </main>
      </div>
    );
  }

  return (
    <Shell>
      {banner}
      {room.phase !== "lobby" && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-widest">
            {STAGES.map((s, i) => (
              <span key={i} className={`h-2.5 w-8 rounded-full border border-foreground ${i <= room.stage ? "" : "opacity-30"}`} style={{ background: i <= room.stage ? s.color : "transparent" }} />
            ))}
            {!room.solo && <span className="ml-2">Salon {room.code}</span>}
          </div>
          {!room.solo && <MiniScoreboard room={room} meId={me.id} stage={room.stage} />}
        </div>
      )}

      {room.phase === "lobby" && <Lobby room={room} me={me} act={act} onLeave={leave} />}
      {room.phase === "results" && <StageResults key={room.stage} room={room} me={me} act={act} />}
      {room.phase === "finished" && <FinalResults room={room} me={me} act={act} onLeave={leave} />}
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-[100dvh]">
      <TopBar />
      <main className="mx-auto max-w-6xl px-4 pb-12">{children}</main>
      <footer className="pb-6 text-center text-xs text-muted-foreground"><Link href="/aide" className="underline">Règles et barème</Link></footer>
    </div>
  );
}
