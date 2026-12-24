import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { getGetAccountQueryKey, useGetAccount } from "@workspace/api-client-react";
import type { Account, AccountState } from "@workspace/api-client-react";
import { BADGES } from "@workspace/game-rules";
import { num, tr } from "@/lib/i18n";
import { UserPlus } from "lucide-react";

/** The signed-in account, or undefined for guests and when accounts are unavailable: the game goes on either way. */
export function useAccount() {
  const query = useGetAccount({ query: { queryKey: getGetAccountQueryKey(), staleTime: Infinity, retry: 1 } });
  return { account: query.data?.account, loading: query.isPending };
}
export function BadgeGrid({ earned, only = false }: { earned: readonly string[]; only?: boolean }) {
  return (
    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3" data-testid="list-badges">
      {BADGES.filter((b) => !only || earned.includes(b.id)).map((b) => {
        const has = earned.includes(b.id), [name, how] = tr("fr", "en") === "en" ? b.en : b.fr;
        return (
          <li key={b.id} data-earned={has} className={`flex items-center gap-2 rounded-2xl border-2 p-2 ${has ? "border-foreground bg-accent/50" : "border-dashed border-foreground/30"}`}>
            <span aria-hidden className={`text-2xl ${has ? "" : "opacity-40 grayscale"}`}>{b.icon}</span>
            <span className="min-w-0 text-xs leading-tight"><b className="block text-sm">{name}</b>{how}{!has && <span className="sr-only">{tr(" (à gagner)", " (not yet earned)")}</span>}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** At the end of a tournament: what the account gained, or an invitation to create one. */
export function AccountResult({ total }: { total: number }) {
  const { account, loading } = useAccount(), qc = useQueryClient();
  const before = useRef<Account | undefined>(undefined);
  const [after, setAfter] = useState<Account | null>(null);
  useEffect(() => {
    if (!account || before.current) return;
    before.current = account;
    // The result is written just after the last round is closed.
    const id = setTimeout(() => {
      void qc.refetchQueries({ queryKey: getGetAccountQueryKey() }).then(() => setAfter(qc.getQueryData<AccountState>(getGetAccountQueryKey())?.account ?? null));
    }, 700);
    return () => { clearTimeout(id); before.current = undefined; };
  }, [account?.username, qc]);

  if (loading) return null;
  if (!account) return (
    <section className="ticket flex flex-wrap items-center justify-between gap-3 p-5" data-testid="section-signup-invite">
      <p className="max-w-lg"><b className="font-display text-xl">{tr("Gardez vos prochains records", "Keep your next records")}</b><br /><span className="text-sm text-muted-foreground">{tr("Un compte gratuit, sans e-mail, enregistre vos scores et vos badges sur tous vos appareils.", "A free account, no email needed, saves your scores and badges on all your devices.")}</span></p>
      <Link href="/compte" className="btn-arcade bg-secondary py-2 text-sm text-secondary-foreground"><UserPlus size={16} /> {tr("Créer un compte", "Create an account")}</Link>
    </section>
  );
  const old = before.current;
  if (!after || !old || after.played === old.played) return null;
  const fresh = after.badges.filter((b) => !old.badges.includes(b)), record = old.played > 0 && total > old.bestTotal;
  return (
    <section className="ticket p-5" data-testid="section-account-result" role="status">
      <p className="font-display text-xl font-extrabold">{record ? tr(`Nouveau record personnel : ${num(total)} points !`, `New personal best: ${num(total)} points!`) : tr(`Score enregistré. Votre record : ${num(after.bestTotal)} points.`, `Score saved. Your best: ${num(after.bestTotal)} points.`)}</p>
      {fresh.length > 0 && <><p className="mb-2 mt-3 font-bold">{tr(fresh.length > 1 ? "Nouveaux badges" : "Nouveau badge", fresh.length > 1 ? "New badges" : "New badge")}</p><BadgeGrid earned={fresh} only /></>}
    </section>
  );
}
