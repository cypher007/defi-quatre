import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getGetRoomQueryKey, useGetRoom, useRoomAction } from "@workspace/api-client-react";
import type { ActionInput, GameRoom } from "@workspace/api-client-react";
import { loadSession } from "@/lib/game";
import { useToast } from "@/hooks/use-toast";
import { errorMessage } from "@/lib/game";

export type Act = (data: Omit<ActionInput, "token">) => Promise<GameRoom | null>;

export function useGameRoom(code: string) {
  const session = loadSession();
  const valid = session && session.code === code ? session : null;
  const token = valid?.token ?? "";
  const qc = useQueryClient();
  const { toast } = useToast();
  const offsetRef = useRef(0);
  const query = useGetRoom(code, token, {
    query: {
      enabled: !!token, queryKey: getGetRoomQueryKey(code, token), refetchInterval: 500, refetchIntervalInBackground: true, retry: 2,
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

  useEffect(() => {
    if (query.data) offsetRef.current = query.data.serverTime - Date.now();
  }, [query.data, query.dataUpdatedAt]);

  const getNow = useCallback(() => Date.now() + offsetRef.current, []);

  const act: Act = useCallback(
    async (data) => {
      if (!token) return null;
      try {
        const room = await mutateRef.current({ code, data: { token, ...data } });
        offsetRef.current = room.serverTime - Date.now();
        qc.setQueryData<GameRoom>(getGetRoomQueryKey(code, token), (previous) =>
          previous && previous.serverTime > room.serverTime ? previous : room);
        return room;
      } catch (err) {
        toast({ title: "Action refusée", description: errorMessage(err), variant: "destructive" });
        return null;
      }
    },
    [code, token, qc, toast],
  );

  return { session: valid, query, act, getNow };
}

export function useServerNow(getNow: () => number, interval = 100) {
  const [now, setNow] = useState(getNow);
  useEffect(() => {
    const id = setInterval(() => setNow(getNow()), interval);
    return () => clearInterval(id);
  }, [getNow, interval]);
  return now;
}
