import { useEffect, useRef, useState } from "react";
import type { GamePlayer, GameRoom } from "@workspace/api-client-react";
import { questionCount, slotMs } from "@workspace/game-rules";
import { useClock, type Act } from "@/hooks/use-game-room";
import { gameOf } from "@/lib/game";
import { sfx } from "@/lib/sound";

export type StageProps = { room: GameRoom; me: GamePlayer; act: Act; getNow: () => number };
/** Everything the timed games share: current question, chrono, own answers and the verdict on the previous one. */
export function useQuestions({ room, me, act, getNow }: StageProps) {
  const game = gameOf(room), slot = slotMs(game, room.settings), count = questionCount(game);
  const i = useClock(getNow, (now) => Math.max(0, Math.min(count - 1, Math.floor((now - room.startsAt) / slot))));
  const from = room.startsAt + i * slot, to = from + slot;
  const seconds = useClock(getNow, (now) => Math.max(0, Math.ceil((to - now) / 1000)));
  const [local, setLocal] = useState<Record<number, number>>({});
  const sent = useRef(new Set<number>());
  const mine = (n: number) => local[n] ?? ((me.picks[n] ?? -1) >= 0 ? me.picks[n] : undefined);
  const question = room.questions[i], prev = i > 0 ? room.questions[i - 1] : undefined;
  const right = prev?.correct !== undefined && mine(i - 1) === prev.correct;

  const pick = (answer: number) => {
    if (!question || answer >= question.options.length || mine(i) !== undefined || sent.current.has(i)) return;
    sent.current.add(i);
    setLocal((l) => ({ ...l, [i]: answer }));
    sfx.lift();
    void act({ action: "pick", question: i, answer }).then((updated) => {
      if (updated) return;
      sent.current.delete(i);
      setLocal(({ [i]: _refused, ...rest }) => rest);
    });
  };
  const lastRevealed = useRef(-1);
  useEffect(() => {
    if (prev?.correct === undefined || lastRevealed.current === i - 1) return;
    lastRevealed.current = i - 1;
    if (right) sfx.good(); else sfx.bad();
  }, [i, prev?.correct, right]);
  return { game, i, count, from, to, seconds, question, prev, right, mine, chosen: mine(i), pick };
}
