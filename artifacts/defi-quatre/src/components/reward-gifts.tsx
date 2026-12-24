import { useEffect, useMemo, useRef, useState } from "react";
import { Gift, Gem, Trophy, Lock, Sparkles } from "lucide-react";
import { getVirtualGifts, type GiftEntry } from "@/lib/rewards";
import { sfx } from "@/lib/sound";
import { tr } from "@/lib/i18n";

const keyFor = (celebrationId: string, playerId: string) => `defi-quatre:gift:${celebrationId}:${playerId}`;

function readOpened(celebrationId: string, playerId: string) {
  try { return sessionStorage.getItem(keyFor(celebrationId, playerId)) === "1"; } catch { return false; }
}

const STYLES = `
@keyframes gift-shine{0%{transform:translateX(-120%) rotate(20deg)}100%{transform:translateX(220%) rotate(20deg)}}
@keyframes gift-burst{0%{transform:scale(.3) rotate(-25deg);opacity:0}60%{transform:scale(1.15) rotate(6deg);opacity:1}100%{transform:scale(1) rotate(0)}}
@keyframes gift-shake{0%,100%{transform:rotate(0)}20%{transform:rotate(-7deg)}40%{transform:rotate(6deg)}60%{transform:rotate(-4deg)}80%{transform:rotate(3deg)}}
.gift-shine::after{content:"";position:absolute;top:-20%;bottom:-20%;width:30%;background:linear-gradient(90deg,transparent,hsl(0 0% 100% / .75),transparent);animation:gift-shine 2.8s ease-in-out infinite;pointer-events:none}
.gift-burst{animation:gift-burst .6s cubic-bezier(.2,.9,.3,1.3) both}
.gift-shake{animation:gift-shake 1.6s ease-in-out infinite;transform-origin:50% 90%}
@media (prefers-reduced-motion:reduce){.gift-shine::after,.gift-burst,.gift-shake{animation:none}}
`;

const LOOK = {
  1: { bg: "linear-gradient(160deg,hsl(50 100% 78%),hsl(42 100% 55%) 55%,hsl(32 95% 42%))", Icon: Trophy, label: ["Or", "Gold"] },
  2: { bg: "linear-gradient(160deg,hsl(185 100% 88%),hsl(195 95% 62%) 50%,hsl(265 85% 66%))", Icon: Gem, label: ["Cristal", "Crystal"] },
} as const;

export function RewardGifts({ entries, viewerId, celebrationId }: { entries: GiftEntry[]; viewerId: string; celebrationId: string }) {
  const gifts = useMemo(() => getVirtualGifts(entries), [entries]);
  const [opened, setOpened] = useState<Record<string, boolean>>({});
  const [announce, setAnnounce] = useState("");
  const identity = useRef(`${celebrationId}:${viewerId}`);

  useEffect(() => {
    const nextIdentity = `${celebrationId}:${viewerId}`;
    const same = identity.current === nextIdentity;
    identity.current = nextIdentity;
    setOpened(previous => {
      const next: Record<string, boolean> = {};
      gifts.forEach(g => {
        if (g.player.id === viewerId) next[g.player.id] = readOpened(celebrationId, g.player.id) || (same && !!previous[g.player.id]);
      });
      if (Object.keys(next).length === Object.keys(previous).length && Object.keys(next).every(id => next[id] === previous[id])) return previous;
      return next;
    });
  }, [gifts, viewerId, celebrationId]);

  if (gifts.length === 0) return null;

  const open = (id: string, title: string) => {
    if (id !== viewerId) return;
    try { sessionStorage.setItem(keyFor(celebrationId, id), "1"); } catch { /* stockage indisponible */ }
    setOpened((o) => ({ ...o, [id]: true }));
    sfx.good();
    setAnnounce(`${tr("Cadeau ouvert", "Gift opened")} : ${title}.`);
  };

  return (
    <section aria-labelledby={`gifts-title-${celebrationId}`} data-testid="section-reward-gifts" className="ticket p-4 sm:p-5">
      <style>{STYLES}</style>
      <div className="mb-3 flex items-center gap-2">
        <Sparkles className="h-5 w-5 text-accent" aria-hidden />
        <h3 id={`gifts-title-${celebrationId}`} className="font-display text-xl font-extrabold">{tr("Cadeaux virtuels", "Virtual gifts")}</h3>
      </div>
      <ul data-testid="list-reward-gifts" className="grid gap-3" style={gifts.length > 1 ? { gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,300px),1fr))" } : undefined}>
        {gifts.map((g, idx) => {
          const look = LOOK[g.rank as 1 | 2] ?? LOOK[2];
          const mine = g.player.id === viewerId;
          const isOpen = mine && opened[g.player.id];
          const Icon = look.Icon;
          return (
            <li
              key={g.player.id}
              data-testid={`card-gift-${g.player.id}`}
              className="rise relative flex items-center gap-3 overflow-hidden rounded-2xl border-[2.5px] border-foreground bg-card p-3"
              style={{ animationDelay: `${idx * 140}ms`, boxShadow: "0 4px 0 hsl(var(--ink))" }}
            >
              <div
                aria-hidden
                className={`gift-shine relative grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-xl border-[2.5px] border-foreground ${isOpen ? "gift-burst" : mine ? "gift-shake" : ""}`}
                style={{ background: isOpen || !mine ? look.bg : "linear-gradient(160deg,hsl(325 100% 70%),hsl(265 90% 60%))", boxShadow: "0 2px 0 hsl(0 0% 100% / .6) inset,0 3px 0 hsl(var(--ink))" }}
              >
                {isOpen || !mine ? <Icon className="h-8 w-8 text-foreground drop-shadow" strokeWidth={2.4} /> : <Gift className="h-8 w-8 text-white" strokeWidth={2.4} />}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold uppercase tracking-wider opacity-70">
                  {g.rank === 1 ? tr("1re place", "1st place") : tr("2e place", "2nd place")} · {tr(look.label[0], look.label[1])}
                </p>
                <p data-testid={`text-gift-recipient-${g.player.id}`} className="truncate font-bold">
                  {g.player.nickname}{mine && <span className="ml-1 text-xs opacity-70">({tr("vous", "you")})</span>}
                </p>
                {mine ? (
                  isOpen ? (
                    <div className="pop-in" data-testid={`text-gift-revealed-${g.player.id}`}>
                      <p className="font-display font-extrabold">{g.title}</p>
                      <p className="text-sm opacity-80">{g.description}</p>
                    </div>
                  ) : (
                    <button
                      type="button"
                      data-testid={`button-open-gift-${g.player.id}`}
                      onClick={() => open(g.player.id, g.title)}
                      aria-label={g.rank === 1 ? tr("Ouvrir votre cadeau virtuel de première place", "Open your first place gift") : tr("Ouvrir votre cadeau virtuel de deuxième place", "Open your second place gift")}
                      className="btn-arcade mt-1 max-w-full bg-accent px-4 py-1.5 text-sm"
                    >
                      <Gift className="h-4 w-4" aria-hidden /> {tr("Ouvrir mon cadeau", "Open my gift")}
                    </button>
                  )
                ) : (
                  <p className="flex items-center gap-1 text-sm opacity-75">
                    <Lock className="h-3.5 w-3.5" aria-hidden /> {g.title}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-xs opacity-70" data-testid="text-gifts-disclaimer">
        {tr("Récompenses purement virtuelles et symboliques : aucune valeur monétaire, rien à échanger, et elles ne modifient pas les scores.", "Purely virtual, symbolic rewards: no monetary value, nothing to trade, and no effect on scores.")}
      </p>
      <p role="status" aria-live="polite" className="sr-only" data-testid="status-gift">{announce}</p>
    </section>
  );
}
