import { useEffect, useRef, useState } from "react";
import type { GameRoom, GamePlayer } from "@workspace/api-client-react";
import type { Act } from "@/hooks/use-game-room";
import { PLAYER_COLORS } from "@/lib/game";
import { PigeonSvg } from "@/components/brand";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, KeyRound } from "lucide-react";
import { sfx } from "@/lib/sound";
import { mazeScore } from "@workspace/game-rules";

type Dir = "up" | "down" | "left" | "right";
const KEY_POS = [13, 1];
const CAGE = [13, 13];
const DELTA: Record<Dir, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const KEYMAP: Record<string, Dir> = {
  ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right",
  w: "up", z: "up", s: "down", a: "left", q: "left", d: "right",
};

export function MazeStage({ room, me, act, getNow }: { room: GameRoom; me: GamePlayer; act: Act; getNow: () => number }) {
  const hasKey = me.hasKey;
  const [pos, setPos] = useState<[number, number]>([me.position[0] ?? 1, me.position[1] ?? 1]);
  const [bump, setBump] = useState(0);
  const posRef = useRef(pos);
  posRef.current = pos;
  const actRef = useRef(act);
  actRef.current = act;
  const maze = room.maze;
  const escaped = me.escaped;
  const steering = useRef<{ pointer: number; x: number; y: number } | null>(null);

  // sync from server (authoritative) when it differs and no move in flight
  const inflight = useRef(0);
  const lastMove = useRef(0);
  useEffect(() => {
    if (inflight.current === 0) setPos([me.position[0], me.position[1]]);
  }, [me.position[0], me.position[1]]);

  const move = (d: Dir) => {
    if (escaped || inflight.current > 0 || performance.now() - lastMove.current < 90) return;
    const [x, y] = posRef.current;
    const nx = x + DELTA[d][0], ny = y + DELTA[d][1];
    if (maze[ny]?.[nx] !== "0") {
      setBump((b) => b + 1);
      return;
    }
    setPos([nx, ny]);
    posRef.current = [nx, ny];
    lastMove.current = performance.now();
    sfx.step();
    inflight.current++;
    void actRef.current({ action: "move", direction: d }).then((updated) => {
      const player = updated?.players.find((p) => p.id === me.id);
      const actual: [number, number] = player
        ? [player.position[0], player.position[1]]
        : [me.position[0], me.position[1]];
      setPos(actual);
      posRef.current = actual;
      if (player?.hasKey && !hasKey) sfx.good();
    }).finally(() => { inflight.current--; });
  };
  const moveRef = useRef(move);
  moveRef.current = move;

  const steer = () => {
    const target = steering.current;
    if (!target) return;
    const [x, y] = posRef.current;
    const dx = Math.floor(target.x) - x, dy = Math.floor(target.y) - y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < .45) return;
    const horizontal: Dir = dx > 0 ? "right" : "left";
    const vertical: Dir = dy > 0 ? "down" : "up";
    const choices = Math.abs(dx) >= Math.abs(dy) ? [horizontal, vertical] : [vertical, horizontal];
    for (const dir of choices) {
      if ((dir === horizontal && Math.abs(dx) < .45) || (dir === vertical && Math.abs(dy) < .45)) continue;
      const [ox, oy] = DELTA[dir];
      if (maze[y + oy]?.[x + ox] === "0") { moveRef.current(dir); break; }
    }
  };
  const steerRef = useRef(steer);
  steerRef.current = steer;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const d = KEYMAP[e.key] ?? KEYMAP[e.key.toLowerCase()];
      if (d) {
        e.preventDefault();
        moveRef.current(d);
      }
    };
    window.addEventListener("keydown", onKey);
    const repeat = window.setInterval(() => steerRef.current(), 120);
    const stop = () => { steering.current = null; };
    window.addEventListener("blur", stop);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("blur", stop);
      clearInterval(repeat);
    };
  }, []);

  const n = maze.length || 15;
  const pointerTarget = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { pointer: e.pointerId, x: ((e.clientX - rect.left) / rect.width) * (n + .6) - .3, y: ((e.clientY - rect.top) / rect.height) * (n + .6) - .3 };
  };
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[1fr_280px]">
      <div className="mx-auto w-full max-w-[min(600px,64dvh)]">
        <svg viewBox={`-0.3 -0.3 ${n + 0.6} ${n + 0.6}`} className={`no-touch w-full cursor-grab rounded-2xl border-[2.5px] border-foreground bg-[hsl(44_96%_62%)] shadow-[0_8px_0_hsl(252_38%_15%),0_18px_25px_#30146033] ${bump ? "pop-in" : ""}`} data-testid="svg-maze"
          role="application" aria-label="Labyrinthe : glissez le doigt ou la souris pour guider votre pigeon"
          onPointerDown={(e) => {
            if (e.button !== 0 || escaped || steering.current) return;
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            steering.current = pointerTarget(e);
            steerRef.current();
          }}
          onPointerMove={(e) => {
            if (steering.current?.pointer !== e.pointerId) return;
            e.preventDefault();
            steering.current = pointerTarget(e);
            steerRef.current();
          }}
          onPointerUp={(e) => {
            if (steering.current?.pointer !== e.pointerId) return;
            steering.current = null;
            if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
          }}
          onPointerCancel={() => { steering.current = null; }}
          onLostPointerCapture={() => { steering.current = null; }}
        >
          {maze.map((row, y) =>
            row.split("").map((c, x) =>
              c === "1" ? <rect key={`${x}-${y}`} x={x + 0.04} y={y + 0.04} width="0.92" height="0.92" rx="0.18" fill="hsl(252 38% 15%)" /> : null,
            ),
          )}
          {!hasKey && (
            <g transform={`translate(${KEY_POS[0] + 0.5} ${KEY_POS[1] + 0.5})`}>
              <circle r="0.42" fill="hsl(40 70% 97%)" stroke="hsl(252 38% 15%)" strokeWidth="0.06" />
              <circle cx="-0.12" r="0.14" fill="none" stroke="hsl(6 84% 54%)" strokeWidth="0.08" />
              <path d="M0.02 0 H0.3 M0.2 0 V0.12 M0.28 0 V0.1" stroke="hsl(6 84% 54%)" strokeWidth="0.08" />
            </g>
          )}
          <g transform={`translate(${CAGE[0]} ${CAGE[1]})`}>
            <rect x="0.05" y="0.05" width="0.9" height="0.9" rx="0.15" fill="hsl(40 70% 97%)" stroke="hsl(252 38% 15%)" strokeWidth="0.06" />
            <PigeonSvg x={0.1} y={0.1} size={0.8} free={escaped} />
            {!escaped && [0.3, 0.5, 0.7].map((b) => <line key={b} x1={b} y1="0.08" x2={b} y2="0.92" stroke="hsl(252 38% 15%)" strokeWidth="0.05" />)}
          </g>
          {room.players.map((p, i) => {
            const isMe = p.id === me.id;
            const [px, py] = isMe ? pos : p.position;
            return isMe ? (
              <g key={p.id} transform={`translate(${px} ${py})`} style={{ transition: "transform .09s" }} data-testid="pigeon-player" data-x={px} data-y={py}>
                <circle cx=".5" cy=".5" r=".46" fill={PLAYER_COLORS[i % 4]} stroke="white" strokeWidth=".055" />
                <PigeonSvg x={0.05} y={0.05} size={0.9} free />
              </g>
            ) : (
              <circle
                key={p.id}
                cx={px + 0.5}
                cy={py + 0.5}
                r={isMe ? 0.36 : 0.22}
                fill={PLAYER_COLORS[i % 4]}
                stroke="hsl(252 38% 15%)"
                strokeWidth={isMe ? 0.08 : 0.04}
                opacity={isMe ? 1 : 0.6}
                style={{ transition: "cx .09s, cy .09s" }}
              />
            );
          })}
        </svg>
      </div>
      <aside className="ticket p-4">
        <div className={`flex items-center gap-3 rounded-xl border-2 border-foreground p-3 ${hasKey ? "bg-secondary text-secondary-foreground" : "bg-muted"}`} data-testid="status-key">
          <KeyRound />
          <span className="font-bold">{escaped ? "Pigeon libéré !" : hasKey ? "Clé en poche : filez à la cage" : "Trouvez d'abord la clé (en haut à droite)"}</span>
        </div>
        <p className="mt-3 rounded-xl bg-accent p-3 text-sm font-semibold">Glissez le doigt ou la souris pour guider votre pigeon. Maintenez dans une direction pour avancer, sans traverser les murs.</p>
        <p className="mt-3 text-sm text-muted-foreground">Flèches, WASD, ZQSD et boutons ci-dessous également disponibles. La cage ne s'ouvre qu'avec la clé. Plus vous êtes rapide, plus vous marquez.</p>
        <p className="mt-3 rounded-xl border-2 border-foreground bg-card p-3 font-mono text-sm font-bold" data-testid="text-maze-reward">
          {escaped ? "Points gagnés" : "Gain si vous terminez maintenant"} : {escaped ? me.scores[3] : getNow() >= room.endsAt ? 0 : mazeScore(getNow() - room.startsAt)} pts
          <span className="mt-1 block font-sans text-xs font-normal">45 secondes maximum · bonus réduit de 40 points par seconde.</span>
        </p>
        <div className="mt-4 grid grid-cols-3 gap-2 no-touch" aria-label="Pavé directionnel">
          <span />
          <PadButton dir="up" onMove={move} icon={<ArrowUp />} />
          <span />
          <PadButton dir="left" onMove={move} icon={<ArrowLeft />} />
          <PadButton dir="down" onMove={move} icon={<ArrowDown />} />
          <PadButton dir="right" onMove={move} icon={<ArrowRight />} />
        </div>
      </aside>
    </div>
  );
}

function PadButton({ dir, onMove, icon }: { dir: Dir; onMove: (d: Dir) => void; icon: React.ReactNode }) {
  const labels: Record<Dir, string> = { up: "Haut", down: "Bas", left: "Gauche", right: "Droite" };
  return (
    <button
      data-testid={`button-move-${dir}`}
      aria-label={labels[dir]}
      onPointerDown={(e) => { e.preventDefault(); onMove(dir); }}
      onKeyDown={(e) => { if (e.key === "Enter") onMove(dir); }}
      className="btn-arcade no-touch aspect-square bg-card p-0"
    >
      {icon}
    </button>
  );
}
