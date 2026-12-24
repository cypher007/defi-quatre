import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import { Volume2, VolumeX, HelpCircle, Music2, User, ListMusic, Check } from "lucide-react";
import type { GameId } from "@workspace/game-rules";
import { getLang, setLang, tr } from "@/lib/i18n";
import { isSoundOn, onSoundChange, setSound, isMusicOn, onMusicChange, setMusic, getMusicStyle, onMusicStyleChange, setMusicStyle, getAudioStatus, onAudioStatusChange } from "@/lib/sound";
import { MUSIC_STYLES } from "@/lib/music";

export function LogoMark({ size = 44 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden>
      <rect x="3" y="6" width="42" height="40" rx="12" fill="hsl(252 38% 8%)" /><rect x="3" y="3" width="42" height="42" rx="12" fill="hsl(252 38% 15%)" /><rect x="7" y="5" width="34" height="8" rx="4" fill="hsl(0 0% 100% / .14)" />
      <rect x="8" y="8" width="15" height="15" rx="4" fill="hsl(6 84% 54%)" />
      <rect x="25" y="8" width="15" height="15" rx="7.5" fill="hsl(44 96% 56%)" />
      <rect x="8" y="25" width="15" height="15" rx="4" fill="hsl(172 58% 40%)" transform="rotate(8 15 32)" />
      <circle cx="32.5" cy="32.5" r="7.5" fill="hsl(262 52% 60%)" />
      <circle cx="32.5" cy="32.5" r="2.5" fill="hsl(40 70% 97%)" />
    </svg>
  );
}

export function SoundToggle() {
  const [on, setOn] = useState(isSoundOn());
  const [status, setStatus] = useState(getAudioStatus());
  useEffect(() => onSoundChange(setOn), []);
  useEffect(() => onAudioStatusChange(setStatus), []);
  return (
    <button
      data-testid="button-sound"
      onClick={() => setSound(!on)}
      className="focus-ring grid h-10 w-10 place-items-center knob rounded-full"
      aria-label={on ? tr("Couper le son", "Mute") : tr("Activer le son", "Turn sound on")}
      aria-pressed={on}
      title={status === "unavailable" ? tr("Audio indisponible dans ce navigateur", "Audio is not available in this browser") : on ? tr("Sons activés, cliquer pour tout couper", "Sound on, click to mute everything") : tr("Son coupé, cliquer pour activer", "Muted, click to turn on")}
    >
      {on ? <Volume2 size={18} /> : <VolumeX size={18} />}
    </button>
  );
}

function MusicToggle() {
  const [on, setOn] = useState(isMusicOn());
  const [sound, setSoundState] = useState(isSoundOn());
  const [style, setStyle] = useState(getMusicStyle());
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => onMusicChange(setOn), []);
  useEffect(() => onSoundChange(setSoundState), []);
  useEffect(() => onMusicStyleChange(setStyle), []);
  useEffect(() => {
    if (!menuOpen) return;
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("pointerdown", closeOnOutsideClick);
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      window.removeEventListener("pointerdown", closeOnOutsideClick);
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [menuOpen]);
  const active = on && sound;
  const toggleMusic = () => {
    if (!active) { setSound(true); setMusic(true); } else setMusic(false);
  };
  const styleCopy: Record<string, [string, string]> = {
    arcade: [tr("Arcade", "Arcade"), tr("Rythme rétro et énergique", "Upbeat retro rhythm")],
    chill: [tr("Détente", "Chill"), tr("Ambiance douce et posée", "Soft, relaxed atmosphere")],
    electro: [tr("Électro", "Electro"), tr("Tempo rapide et sons synthétiques", "Fast tempo and synth sounds")],
  };
  return (
    <div className="relative flex items-center gap-1" ref={menuRef}>
      <button data-testid="button-music" onClick={toggleMusic} className={`focus-ring relative grid h-10 w-10 place-items-center knob rounded-full ${active ? "knob-accent" : ""}`}
        aria-label={active ? tr("Couper la musique de fond", "Turn music off") : tr("Activer la musique de fond", "Turn music on")} aria-pressed={active}
        title={active ? tr("Musique activée", "Music on") : tr("Musique coupée", "Music off")}>
        <Music2 size={18} />
        {!active && <span className="absolute h-0.5 w-6 rotate-45 bg-foreground" />}
      </button>
      <button data-testid="button-music-options" onClick={() => setMenuOpen(open => !open)}
        className="focus-ring grid h-9 w-9 place-items-center knob rounded-full"
        aria-label={tr("Choisir une ambiance musicale", "Choose a music style")} aria-expanded={menuOpen} aria-controls="music-style-panel" title={tr("Choisir une ambiance musicale", "Choose a music style")}>
        <ListMusic size={17} />
      </button>
      {menuOpen && (
        <div id="music-style-panel" className="ticket absolute right-0 top-full z-50 mt-3 w-64 p-3 text-foreground" role="group" aria-label={tr("Ambiance musicale", "Music style")}>
          <p className="px-2 pb-2 font-mono text-xs uppercase tracking-wider">{tr("Ambiance musicale", "Music style")}</p>
          <div className="grid gap-1">
            {MUSIC_STYLES.map(option => (
              <button key={option.id} type="button" aria-pressed={style === option.id}
                data-testid={`button-music-style-${option.id}`}
                onClick={() => { setMusicStyle(option.id); setMenuOpen(false); }}
                className={`focus-ring flex min-h-12 items-center justify-between rounded-xl px-3 py-2 text-left hover:bg-muted ${style === option.id ? "bg-muted" : ""}`}>
                <span>
                  <span className="block font-bold">{styleCopy[option.id][0]}</span>
                  <span className="block text-xs text-muted-foreground">{styleCopy[option.id][1]}</span>
                </span>
                {style === option.id && <Check size={18} aria-hidden />}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function TopBar({ right }: { right?: React.ReactNode }) {
  return (
    <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-4">
      <Link href="/" data-testid="link-home" className="focus-ring flex items-center gap-2 rounded-xl">
        <LogoMark size={38} />
        <span className="hidden font-display text-xl font-extrabold text-3d min-[480px]:inline">Qizl</span>
      </Link>
      <div className="flex items-center gap-2">
        {right}
        <button data-testid="button-lang" onClick={() => setLang(getLang() === "en" ? "fr" : "en")} lang={tr("en", "fr")} aria-label={tr("Switch to English", "Passer en français")} className="focus-ring grid h-10 w-10 place-items-center knob rounded-full font-mono text-sm font-bold">{tr("EN", "FR")}</button>
        <Link href="/compte" data-testid="link-account" aria-label={tr("Mon compte", "My account")} className="focus-ring grid h-10 w-10 place-items-center knob rounded-full"><User size={18} /></Link>
        <Link href="/aide" data-testid="link-help" aria-label={tr("Aide et barème", "Help and scoring")} className="focus-ring grid h-10 w-10 place-items-center knob rounded-full">
          <HelpCircle size={18} />
        </Link>
        <SoundToggle />
        <MusicToggle />
      </div>
    </header>
  );
}

const INK = "hsl(252 38% 15%)", PAPER = "hsl(40 70% 97%)";
const NEW_ICONS: Partial<Record<GameId, React.ReactNode>> = {
  flags: <><path d="M9 5v31" stroke={INK} strokeWidth="3.5" strokeLinecap="round" /><path d="M10 7q7-4 12 0t11 0v17q-6 4-11 0t-12 0z" fill="hsl(205 80% 50%)" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" /><circle cx="21" cy="15.500" r="4" fill="hsl(44 96% 56%)" /></>,
  citizen: <><rect x="5" y="17" width="30" height="19" rx="4" fill="hsl(145 60% 38%)" stroke={INK} strokeWidth="2.5" /><path d="M12 22h16" stroke={INK} strokeWidth="3" strokeLinecap="round" /><path d="M14 21V6h12v15" fill={PAPER} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" /><path d="M17 12l2.500 2.500 4.500-5" fill="none" stroke="hsl(6 84% 50%)" strokeWidth="2.5" strokeLinecap="round" /></>,
  math: <><rect x="6" y="4" width="28" height="32" rx="6" fill="hsl(328 70% 52%)" stroke={INK} strokeWidth="2.5" /><path d="M13 13h6M16 10v6M23 13h5M13.500 24.500l4 4M17.500 24.500l-4 4M23 25h5M23 29h5" stroke={PAPER} strokeWidth="2.5" strokeLinecap="round" /></>,
  memory: <><rect x="4" y="9" width="17" height="24" rx="4" fill="hsl(24 90% 54%)" stroke={INK} strokeWidth="2.5" transform="rotate(-8 12 21)" /><rect x="19" y="8" width="17" height="24" rx="4" fill={PAPER} stroke={INK} strokeWidth="2.5" transform="rotate(8 27 20)" /><path d="M27 25q-6-4-4-7t4 0q2-3 4.500 0t-4.500 7z" fill="hsl(6 84% 54%)" /></>,
  words: <><rect x="3" y="12" width="16" height="16" rx="4" fill="hsl(235 60% 58%)" stroke={INK} strokeWidth="2.500" transform="rotate(-9 11 20)" /><rect x="21" y="12" width="16" height="16" rx="4" fill="hsl(44 96% 56%)" stroke={INK} strokeWidth="2.500" transform="rotate(8 29 20)" /><text x="11" y="25" textAnchor="middle" fontSize="13" fontWeight="800" fill={PAPER} transform="rotate(-9 11 20)">Z</text><text x="29" y="25" textAnchor="middle" fontSize="13" fontWeight="800" fill={INK} transform="rotate(8 29 20)">A</text></>,
};
/** Small SVG pictogram of each game */
export function StageIcon({ game, size = 40 }: { game: GameId; size?: number }) {
  const s = { width: size, height: size, viewBox: "0 0 40 40" };
  if (NEW_ICONS[game]) return <svg {...s} aria-hidden>{NEW_ICONS[game]}</svg>;
  if (game === "fruits")
    return (
      <svg {...s} aria-hidden>
        <circle cx="20" cy="22" r="14" fill="hsl(6 84% 54%)" stroke="hsl(252 38% 15%)" strokeWidth="2.5" />
        <path d="M20 8 q4 -6 9 -4 q-3 5 -9 4" fill="hsl(172 58% 40%)" stroke="hsl(252 38% 15%)" strokeWidth="2" />
        <path d="M6 32 L34 10" stroke="hsl(40 70% 97%)" strokeWidth="3" strokeLinecap="round" />
      </svg>
    );
  if (game === "quiz")
    return (
      <svg {...s} aria-hidden>
        <rect x="5" y="6" width="30" height="24" rx="6" fill="hsl(262 52% 56%)" stroke="hsl(252 38% 15%)" strokeWidth="2.5" />
        <path d="M12 30 l-2 7 l8 -7" fill="hsl(262 52% 56%)" stroke="hsl(252 38% 15%)" strokeWidth="2.5" strokeLinejoin="round" />
        <text x="20" y="25" textAnchor="middle" fontSize="18" fontWeight="800" fill="hsl(40 70% 97%)">?</text>
      </svg>
    );
  if (game === "dishes")
    return (
      <svg {...s} aria-hidden>
        <circle cx="20" cy="20" r="16" fill="hsl(40 70% 97%)" stroke="hsl(252 38% 15%)" strokeWidth="2.5" />
        <circle cx="20" cy="20" r="10" fill="hsl(172 58% 40%)" />
        <circle cx="17" cy="18" r="4" fill="hsl(44 96% 56%)" />
        <circle cx="24" cy="23" r="3.5" fill="hsl(6 84% 54%)" />
      </svg>
    );
  return (
    <svg {...s} aria-hidden>
      <path d="M6 6h11c-2 5 8 5 6 0h11v11c-5-2-5 8 0 6v11H23c2-5-8-5-6 0H6V23c5 2 5-8 0-6z" fill="hsl(44 96% 56%)" stroke="hsl(252 38% 15%)" strokeWidth="2.5" strokeLinejoin="round" />
    </svg>
  );
}

export function PigeonSvg({ size = 40, free = false }: { size?: number; free?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden>
      <ellipse cx="20" cy="25" rx="11" ry="8" fill="hsl(220 12% 62%)" stroke="hsl(252 38% 15%)" strokeWidth="2" />
      <circle cx="27" cy="15" r="6" fill="hsl(220 12% 70%)" stroke="hsl(252 38% 15%)" strokeWidth="2" />
      <path d="M32 15 l5 2 l-5 1.5z" fill="hsl(44 96% 50%)" stroke="hsl(252 38% 15%)" strokeWidth="1.2" />
      <circle cx="28.5" cy="14" r="1.4" fill="hsl(252 38% 15%)" />
      <path d="M24 20 q2 3 5 1" stroke="hsl(172 58% 40%)" strokeWidth="2.4" fill="none" />
      <path d={free ? "M12 22 q-8 -12 2 -14 q2 8 6 12" : "M11 24 q4 -4 10 -1"} fill="hsl(220 12% 55%)" stroke="hsl(252 38% 15%)" strokeWidth="2" />
    </svg>
  );
}
