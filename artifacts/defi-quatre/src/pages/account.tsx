import { useEffect, useState } from "react";
import { Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { getGetAccountQueryKey, useDeleteAccount, useGetAccount, useLogIn, useLogOut, useResetPassword, useSignUp } from "@workspace/api-client-react";
import type { Account, AccountState } from "@workspace/api-client-react";
import type { GameId } from "@workspace/game-rules";
import { TopBar, StageIcon } from "@/components/brand";
import { BadgeGrid } from "@/components/account-panel";
import { errorMessage, gameInfo, loadSession } from "@/lib/game";
import { getLang, num, tr } from "@/lib/i18n";
import { ArrowLeft, Check, Copy, KeyRound, LogOut, Trash2 } from "lucide-react";

type Mode = "signup" | "login" | "reset";
export default function AccountPage() {
  useEffect(() => { document.title = tr("Mon compte — Défi Quatre", "My account — Défi Quatre"); }, []);
  const qc = useQueryClient();
  const me = useGetAccount({ query: { queryKey: getGetAccountQueryKey(), staleTime: 0, retry: 1 } });
  const [code, setCode] = useState("");
  const signed = (state: AccountState, recovery = "") => { qc.setQueryData(getGetAccountQueryKey(), state); setCode(recovery); window.scrollTo(0, 0); };
  const account = me.data?.account, session = loadSession();
  return (
    <div className="min-h-[100dvh]">
      <TopBar />
      <main className="mx-auto max-w-3xl px-4 pb-16">
        <Link href={session ? `/salon/${session.code}` : "/"} data-testid="link-back" className="focus-ring inline-flex min-h-10 items-center gap-1 rounded-full text-sm font-semibold hover:underline"><ArrowLeft size={14} /> {session ? tr("Retour à ma partie", "Back to my game") : tr("Accueil", "Home")}</Link>
        {code && <RecoveryCode code={code} onDone={() => setCode("")} />}
        {me.isPending ? <div className="ticket mt-4 h-64 animate-pulse bg-muted" />
          : me.isError && !me.data ? <p className="ticket mt-4 p-6" role="alert">{tr("Les comptes sont momentanément indisponibles. Vous pouvez jouer sans compte.", "Accounts are unavailable for now. You can play without one.")}</p>
          : account ? <Profile account={account} onLeft={() => signed({})} /> : <Forms onSigned={signed} />}
      </main>
    </div>
  );
}

function RecoveryCode({ code, onDone }: { code: string; onDone: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <section className="ticket mt-4 border-primary bg-accent p-5" role="alert" data-testid="section-recovery">
      <h2 className="flex items-center gap-2 font-display text-2xl font-extrabold"><KeyRound size={22} /> {tr("Notez votre code de secours", "Write down your recovery code")}</h2>
      <p className="mt-1">{tr("Il remplace un mot de passe oublié. Il ne sera plus jamais affiché, et sans lui le compte est perdu.", "It replaces a forgotten password. It will never be shown again, and without it the account is lost.")}</p>
      <p className="my-4 select-all rounded-xl border-2 border-foreground bg-card p-3 text-center font-mono text-xl font-bold tracking-wider sm:text-2xl" data-testid="text-recovery">{code}</p>
      <div className="flex flex-wrap gap-2">
        <button className="btn-arcade bg-card py-2 text-sm" onClick={() => void navigator.clipboard?.writeText(code).then(() => setCopied(true), () => {})}>{copied ? <Check size={16} /> : <Copy size={16} />} {copied ? tr("Copié", "Copied") : tr("Copier", "Copy")}</button>
        <button data-testid="button-recovery-done" className="btn-arcade bg-primary py-2 text-sm text-primary-foreground" onClick={onDone}>{tr("C’est noté", "I wrote it down")}</button>
      </div>
    </section>
  );
}

function Forms({ onSigned }: { onSigned: (state: AccountState, recovery?: string) => void }) {
  const [mode, setMode] = useState<Mode>("signup");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [visible, setVisible] = useState(false);
  const signUp = useSignUp(), logIn = useLogIn(), reset = useResetPassword();
  const active = { signup: signUp, login: logIn, reset }[mode];
  const submit = () => {
    const data = { username: username.trim(), password };
    if (mode === "login") logIn.mutate({ data }, { onSuccess: (s) => onSigned(s) });
    else if (mode === "signup") signUp.mutate({ data }, { onSuccess: (s) => onSigned({ account: s.account }, s.recoveryCode) });
    else reset.mutate({ data: { ...data, recoveryCode: recoveryCode.trim() } }, { onSuccess: (s) => onSigned({ account: s.account }, s.recoveryCode) });
  };
  const title = { signup: tr("Créer un compte", "Create an account"), login: tr("Se connecter", "Sign in"), reset: tr("Mot de passe oublié", "Forgotten password") };
  const ready = username.trim().length >= 3 && password.length >= (mode === "login" ? 1 : 8) && (mode !== "reset" || recoveryCode.replace(/[^a-z0-9]/gi, "").length === 16);
  const field = "mt-1 w-full well rounded-2xl px-3 py-3 text-lg font-semibold outline-none";
  return (
    <section className="ticket mt-4 p-5 sm:p-7">
      <h1 className="font-display text-4xl font-extrabold">{title[mode]}</h1>
      <p className="mt-2 text-muted-foreground">{tr("Facultatif : on peut toujours jouer sans compte. Il garde vos records et vos badges sur tous vos appareils. Ni e-mail ni téléphone demandés.", "Optional: you can always play without one. It keeps your records and badges on all your devices. No email or phone needed.")}</p>
      <div className="mt-4 flex flex-wrap gap-2" role="group">
        {(["signup", "login", "reset"] as const).map((m) => <button key={m} type="button" data-testid={`tab-${m}`} aria-pressed={mode === m} onClick={() => { active.reset(); setMode(m); }} className={`focus-ring min-h-10 rounded-full border-2 border-foreground px-3 text-sm font-bold ${mode === m ? "bg-secondary text-secondary-foreground" : "bg-card"}`}>{title[m]}</button>)}
      </div>
      <form className="mt-5 space-y-4" onSubmit={(e) => { e.preventDefault(); if (ready && !active.isPending) submit(); }}>
        <label className="block font-bold">{tr("Nom de joueur", "Player name")}
          <input data-testid="input-username" className={field} value={username} maxLength={20} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoCapitalize="none" spellCheck={false} />
          {mode === "signup" && <span className="text-sm font-normal text-muted-foreground">{tr("3 à 20 lettres, chiffres, tirets. Évitez votre nom complet.", "3 to 20 letters, digits, dashes. Avoid your full name.")}</span>}
        </label>
        {mode === "reset" && <label className="block font-bold">{tr("Code de secours", "Recovery code")}
          <input data-testid="input-recovery" className={`${field} font-mono uppercase`} value={recoveryCode} maxLength={24} onChange={(e) => setRecoveryCode(e.target.value)} autoComplete="off" placeholder="XXXX-XXXX-XXXX-XXXX" />
        </label>}
        <label className="block font-bold">{mode === "reset" ? tr("Nouveau mot de passe", "New password") : tr("Mot de passe", "Password")}
          <input data-testid="input-password" className={field} type={visible ? "text" : "password"} value={password} maxLength={128} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === "login" ? "current-password" : "new-password"} />
          {mode !== "login" && <span className="text-sm font-normal text-muted-foreground">{tr("8 caractères minimum. Une phrase est plus sûre qu’un mot.", "At least 8 characters. A phrase is safer than a word.")}</span>}
        </label>
        <label className="flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5" checked={visible} onChange={(e) => setVisible(e.target.checked)} /> {tr("Afficher le mot de passe", "Show the password")}</label>
        {active.isError && <p role="alert" data-testid="error-account" className="rounded-xl border-2 border-destructive bg-card p-3 text-sm font-semibold text-destructive">{errorMessage(active.error)}</p>}
        <button type="submit" data-testid="button-account-submit" disabled={!ready || active.isPending} className="btn-arcade w-full bg-primary text-lg text-primary-foreground">{active.isPending ? "…" : mode === "reset" ? tr("Changer le mot de passe", "Change the password") : title[mode]}</button>
      </form>
    </section>
  );
}

function Profile({ account: a, onLeft }: { account: Account; onLeft: () => void }) {
  const logOut = useLogOut(), remove = useDeleteAccount();
  const [password, setPassword] = useState("");
  const stats: [string, string][] = [
    [tr("Tournois", "Tournaments"), num(a.played)], [tr("Victoires", "Wins"), num(a.wins)], [tr("Record", "Best score"), num(a.bestTotal)],
    [tr("Meilleure série", "Best streak"), num(a.bestRun)], [tr("Puzzle le plus rapide", "Fastest puzzle"), a.fastestPuzzleMs === undefined ? "—" : `${num(Math.round(a.fastestPuzzleMs / 100) / 10)} s`],
  ];
  return (
    <div className="mt-4 space-y-5">
      <section className="ticket p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-display text-4xl font-extrabold" data-testid="text-username">{a.username}</h1>
          <button data-testid="button-logout" disabled={logOut.isPending} onClick={() => logOut.mutate(undefined, { onSuccess: onLeft })} className="btn-arcade bg-card py-2 text-sm"><LogOut size={16} /> {tr("Se déconnecter", "Sign out")}</button>
        </div>
        <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {stats.map(([label, value]) => <div key={label} className="rounded-2xl bg-muted p-3"><dt className="text-xs leading-tight">{label}</dt><dd className="mt-1 font-display text-2xl font-extrabold tabular-nums">{value}</dd></div>)}
        </dl>
        {a.played === 0 && <p className="mt-4 text-muted-foreground">{tr("Terminez un tournoi en étant connecté pour poser votre premier record.", "Finish a tournament while signed in to set your first record.")}</p>}
      </section>
      <section className="ticket p-5 sm:p-7"><h2 className="mb-3 font-display text-2xl font-extrabold">Badges <span className="font-mono text-base font-normal opacity-70">{a.badges.length}</span></h2><BadgeGrid earned={a.badges} /></section>
      {a.bestByGame.length > 0 && <section className="ticket p-5 sm:p-7">
        <h2 className="mb-3 font-display text-2xl font-extrabold">{tr("Records par jeu", "Best by game")}</h2>
        <ul className="grid gap-2 sm:grid-cols-2">{[...a.bestByGame].sort((x, y) => y.score - x.score).map((g) => { const info = gameInfo(g.game as GameId); return info && <li key={g.game} className="flex items-center gap-3"><StageIcon game={g.game as GameId} size={32} /><span className="flex-1 font-semibold">{info.name}</span><b className="font-mono tabular-nums">{num(g.score)}</b></li>; })}</ul>
        <h2 className="mb-2 mt-6 font-display text-2xl font-extrabold">{tr("Derniers tournois", "Latest tournaments")}</h2>
        <ul className="space-y-1">{a.history.map((h, i) => <li key={i} className="flex justify-between gap-3 border-t border-foreground/10 py-1"><span>{new Date(h.date).toLocaleDateString(getLang() === "en" ? "en-GB" : "fr-FR", { day: "numeric", month: "long" })} · {h.players > 1 ? `${h.rank}/${h.players}` : "solo"}</span><b className="font-mono tabular-nums">{num(h.total)}</b></li>)}</ul>
      </section>}
      <details className="ticket p-5">
        <summary className="cursor-pointer font-bold">{tr("Supprimer mon compte", "Delete my account")}</summary>
        <form className="mt-3 space-y-3" onSubmit={(e) => { e.preventDefault(); remove.mutate({ data: { password } }, { onSuccess: onLeft }); }}>
          <p className="text-sm">{tr("Vos scores et badges seront effacés définitivement.", "Your scores and badges will be erased for good.")}</p>
          <input type="text" autoComplete="username" value={a.username} readOnly hidden />
          <label className="block font-bold">{tr("Mot de passe", "Password")}<input data-testid="input-delete-password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1 w-full well rounded-2xl px-3 py-3 outline-none" /></label>
          {remove.isError && <p role="alert" className="text-sm font-semibold text-destructive">{errorMessage(remove.error)}</p>}
          <button data-testid="button-delete-account" disabled={!password || remove.isPending} className="btn-arcade bg-destructive py-2 text-sm text-white"><Trash2 size={16} /> {tr("Supprimer définitivement", "Delete for good")}</button>
        </form>
      </details>
    </div>
  );
}
