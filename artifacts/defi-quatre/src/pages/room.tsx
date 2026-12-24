import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useParams } from "wouter";
import { useClock, useGameRoom, useWakeLock } from "@/hooks/use-game-room";
import { TopBar } from "@/components/brand";
import { Hud, MiniScoreboard } from "@/components/scoreboard";
import { Countdown, FinalResults, Lobby, StageResults } from "@/components/phases";
import { FruitStage } from "@/components/stages/fruit-stage";
import { ChoiceStage } from "@/components/stages/choice-stage";
import { WordsStage } from "@/components/stages/words-stage";
import { MemoryStage } from "@/components/stages/memory-stage";
import { preloadFruits } from "@/components/stages/fruit-engine";
import { PuzzleStage } from "@/components/stages/puzzle-stage";
import { useAccount } from "@/components/account-panel";
import { assetUrl, clearSession, errorMessage, errorStatus, gameInfo, gameOf, rememberSeen } from "@/lib/game";
import { tr } from "@/lib/i18n";
import { sfx, setAudioScene } from "@/lib/sound";
import { AlertTriangle, RefreshCw, WifiOff } from "lucide-react";

export default function RoomPage() {
  const params = useParams<{ code: string }>();
  const code = (params.code ?? "").toUpperCase();
  useEffect(() => { document.title = `${tr("Salon", "Room")} ${code} — Défi Quatre`; }, [code]);
  const [, navigate] = useLocation();
  const { session, query, act, getNow } = useGameRoom(code);
  const data = query.data;
  // The round opens on the shared clock, without waiting for the next reply.
  const begun = useClock(getNow, (now) => data?.phase === "countdown" && now >= data.startsAt);
  // Leave the finished picture or cards on screen for a moment before the ranking.
  const board = data && ["puzzle", "memory"].includes(gameOf(data));
  const puzzleDone = data?.phase === "results" && board && !!data.players.find((p) => p.id === session?.playerId)?.solved;
  const sawPuzzle = useRef(false);
  const [admired, setAdmired] = useState(false);
  useEffect(() => {
    if (data?.phase === "playing") { sawPuzzle.current = !!board; setAdmired(false); }
    if (!puzzleDone) return;
    const id = setTimeout(() => setAdmired(true), 2200);
    return () => clearTimeout(id);
  }, [data?.phase, data?.stage, board, puzzleDone]);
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
    setAudioScene(room.phase === "playing" ? gameInfo(gameOf(room)).scene : room.phase === "finished" ? "final" : room.phase);
  }, [room?.stage, room?.phase]);
  useEffect(() => () => setAudioScene("lobby"), []);
  // Remembered for the end of the tournament: what the account had before.
  useAccount();
  const seen = room?.seen.join("|");
  useEffect(() => { if (seen) rememberSeen(seen.split("|")); }, [seen]);
  // Load the photos ahead of time: some only stay 4 seconds.
  const photos = room?.preload.join("|");
  useEffect(() => {
    photos?.split("|").filter(Boolean).forEach((path) => {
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
          <h2 className="mt-3 font-display text-2xl font-extrabold">{tr("Salon introuvable", "Room not found")}</h2>
          <p className="mt-2 text-muted-foreground">{errorMessage(query.error)}</p>
          <button data-testid="button-back-home" onClick={() => { clearSession(); navigate("/"); }} className="btn-arcade mt-5 bg-primary text-primary-foreground">{tr("Retour à l’accueil", "Back to home")}</button>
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
            <h2 className="mt-3 font-display text-2xl font-extrabold">{tr("Connexion impossible", "Cannot connect")}</h2>
            <p className="mt-2 text-muted-foreground">{errorMessage(query.error)}</p>
            <button data-testid="button-retry-room" onClick={() => query.refetch()} className="btn-arcade mt-5 bg-accent"><RefreshCw size={16} /> {tr("Réessayer", "Try again")}</button>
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
          <h2 className="font-display text-2xl font-extrabold">{tr("Vous n’êtes plus dans ce salon", "You are no longer in this room")}</h2>
          <button data-testid="button-rejoin" onClick={() => { clearSession(); navigate(`/?salon=${code}`); }} className="btn-arcade mt-5 bg-primary text-primary-foreground">{tr("Rejoindre à nouveau", "Join again")}</button>
        </div>
      </Shell>
    );
  }

  const reconnecting = query.isError;
  const banner = reconnecting && (
        <div className="mx-3 mt-2 flex items-center gap-2 rounded-full border-2 border-foreground bg-accent px-4 py-2 text-sm font-semibold" role="status" data-testid="status-reconnecting">
          <WifiOff size={16} /> {tr("Reconnexion au serveur…", "Reconnecting…")}
        </div>
      );

  if (room.phase === "countdown") return <Countdown room={room} getNow={getNow} />;
  if (room.phase === "playing") {
    const score = (me.scores[room.stage] ?? 0) + (gameOf(room) === "fruits" ? pendingFruit : 0), game = gameOf(room), wood = game === "fruits", stage = { room, me, act, getNow };
    return (
      <div className={`arena ${wood ? "arena-wood" : ""}`}>
        <Hud room={room} meId={me.id} score={score} total={me.total} getNow={getNow} overlay={wood} />
        {banner}
        <main key={room.stage} className="flex min-h-0 flex-1 flex-col">
          {game === "fruits" ? <FruitStage {...stage} onLocalScore={setPendingFruit} />
            : game === "puzzle" ? <PuzzleStage {...stage} />
            : game === "memory" ? <MemoryStage {...stage} />
            : game === "words" ? <WordsStage {...stage} />
            : <ChoiceStage {...stage} />}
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
            {room.settings.games.map((g, i) => (
              <span key={g} className={`h-2.5 w-8 rounded-full border border-foreground ${i <= room.stage ? "" : "opacity-30"}`} style={{ background: i <= room.stage ? gameInfo(g).color : "transparent" }} />
            ))}
            {!room.solo && <span className="ml-2">{tr("Salon", "Room")} {room.code}</span>}
          </div>
          {!room.solo && <MiniScoreboard room={room} meId={me.id} />}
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
      <footer className="pb-6 text-center text-xs text-muted-foreground"><Link href="/aide" className="underline">{tr("Règles et barème", "Rules and scoring")}</Link></footer>
    </div>
  );
}
