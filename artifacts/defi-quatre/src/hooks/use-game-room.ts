import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getGetRoomQueryKey, getRoom, useGetRoom, useRoomAction } from "@workspace/api-client-react";
import type { ActionInput, GameRoom } from "@workspace/api-client-react";
import { ServerClock } from "@/lib/clock";
import { isTimed, slotMs } from "@workspace/game-rules";
import { errorMessage, gameOf, loadSession } from "@/lib/game";
import { tr } from "@/lib/i18n";
import { useToast } from "@/hooks/use-toast";

export type Act = (data: Omit<ActionInput, "token">, options?: { silent?: boolean }) => Promise<GameRoom | null>;

/** Next useful moment to ask the server: relaxed by default, exact at every deadline. */
export function pollDelay(room: GameRoom | undefined, now: number) {
  if (!room) return 1000;
  const { solo, phase, startsAt, endsAt } = room, game = gameOf(room);
  const regular = phase === "playing" || phase === "countdown" ? (solo ? 2500 : 700) : solo ? 4000 : 1000;
  const slot = isTimed(game) ? slotMs(game, room.settings) : 0;
  const deadlines = phase === "countdown" ? [startsAt] : phase === "playing" ? [endsAt] : [];
  // The previous answer is revealed as soon as the next question starts.
  if (phase === "playing" && slot) deadlines.push(startsAt + (Math.floor((now - startsAt) / slot) + 1) * slot);
  const next = Math.min(...deadlines.map((t) => t - now + 30).filter((d) => d > 0), regular);
  return Math.max(120, Math.round(next));
}

export function useGameRoom(code: string) {
  const session = loadSession();
  const valid = session && session.code === code ? session : null;
  const token = valid?.token ?? "";
  const qc = useQueryClient();
  const { toast } = useToast();
  const [clock] = useState(() => new ServerClock());
  const query = useGetRoom(code, token, {
    query: {
      enabled: !!token, queryKey: getGetRoomQueryKey(code, token), refetchIntervalInBackground: true, retry: 2,
      queryFn: async ({ signal }) => {
        const sentAt = performance.now();
        const room = await getRoom(code, token, { signal });
        clock.sample(room.serverTime, sentAt);
        return room;
      },
      refetchInterval: (q) => pollDelay(q.state.data as GameRoom | undefined, clock.now()),
      structuralSharing: (oldData, newData) => {
        const previous = oldData as GameRoom | undefined;
        const incoming = newData as GameRoom;
        return previous && previous.serverTime > incoming.serverTime ? previous : incoming;
      },
    },
  });
  const action = useRoomAction();
  const mutateRef = useRef(action.mutateAsync);
  mutateRef.current = action.mutateAsync;

  const act: Act = useCallback(
    async (data, options) => {
      if (!token) return null;
      const sentAt = performance.now();
      try {
        const room = await mutateRef.current({ code, data: { token, ...data } });
        clock.sample(room.serverTime, sentAt);
        qc.setQueryData<GameRoom>(getGetRoomQueryKey(code, token), (previous) =>
          previous && previous.serverTime > room.serverTime ? previous : room);
        return room;
      } catch (err) {
        if (!options?.silent) toast({ title: tr("Action refusée", "Action refused"), description: errorMessage(err), variant: "destructive" });
        return null;
      }
    },
    [code, token, qc, toast, clock],
  );

  return { session: valid, query, act, getNow: clock.now };
}

/** Re-renders only when the selected value changes (a second, a question…), not on every tick. */
export function useClock<T>(getNow: () => number, select: (now: number) => T, every = 60): T {
  const selectRef = useRef(select);
  selectRef.current = select;
  const [, refresh] = useState(0);
  const value = select(getNow());
  const shown = useRef(value);
  shown.current = value;
  useEffect(() => {
    const id = setInterval(() => {
      if (!Object.is(selectRef.current(getNow()), shown.current)) refresh((n) => n + 1);
    }, every);
    return () => clearInterval(id);
  }, [getNow, every]);
  return value;
}

/** Keeps the phone screen on during a round. */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null, done = false;
    const request = async () => {
      if (document.hidden) return;
      try {
        lock = await navigator.wakeLock.request("screen");
        if (done) void lock.release();
      } catch { /* Low battery or unsupported: the game goes on. */ }
    };
    void request();
    document.addEventListener("visibilitychange", request);
    return () => {
      done = true;
      document.removeEventListener("visibilitychange", request);
      void lock?.release().catch(() => {});
    };
  }, [active]);
}
