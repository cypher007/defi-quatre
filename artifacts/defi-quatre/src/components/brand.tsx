import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import { Volume2, VolumeX, HelpCircle, Music2, ListMusic, Check } from "lucide-react";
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
      aria-label={on ? "Couper le son" : "Activer le son"}
      aria-pressed={on}
      title={status === "unavailable" ? "Audio indisponible dans ce navigateur" : on ? "Sons et applaudissements activés — cliquer pour tout couper" : "Son coupé — cliquer pour activer"}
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
  return (
    <div className="relative flex items-center gap-1" ref={menuRef}>
      <button data-testid="button-music" onClick={toggleMusic} className={`focus-ring relative grid h-10 w-10 place-items-center knob rounded-full ${active ? "knob-accent" : ""}`}
        aria-label={active ? "Couper la musique de fond" : "Activer la musique de fond"} aria-pressed={active}
        title={active ? "Musique activée" : "Musique coupée"}>
        <Music2 size={18} />
        {!active && <span className="absolute h-0.5 w-6 rotate-45 bg-foreground" />}
      </button>
      <button data-testid="button-music-options" onClick={() => setMenuOpen(open => !open)}
        className="focus-ring grid h-9 w-9 place-items-center knob rounded-full"
        aria-label="Choisir une ambiance musicale" aria-expanded={menuOpen} aria-controls="music-style-panel" title="Choisir une ambiance musicale">
        <ListMusic size={17} />
      </button>
      {menuOpen && (
        <div id="music-style-panel" className="ticket absolute right-0 top-full z-50 mt-3 w-64 p-3 text-foreground" role="group" aria-label="Ambiance musicale">
          <p className="px-2 pb-2 font-mono text-xs uppercase tracking-wider">Ambiance musicale</p>
          <div className="grid gap-1">
            {MUSIC_STYLES.map(option => (
              <button key={option.id} type="button" aria-pressed={style === option.id}
                data-testid={`button-music-style-${option.id}`}
                onClick={() => { setMusicStyle(option.id); setMenuOpen(false); }}
                className={`focus-ring flex min-h-12 items-center justify-between rounded-xl px-3 py-2 text-left hover:bg-muted ${style === option.id ? "bg-muted" : ""}`}>
                <span>
                  <span className="block font-bold">{option.label}</span>
                  <span className="block text-xs text-muted-foreground">{option.description}</span>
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
        <span className="font-display text-3xl font-extrabold text-3d">Qizl</span>
      </Link>
      <div className="flex items-center gap-2">
        {right}
        <Link href="/aide" data-testid="link-help" aria-label="Aide et barème" className="focus-ring grid h-10 w-10 place-items-center knob rounded-full">
          <HelpCircle size={18} />
        </Link>
        <SoundToggle />
        <MusicToggle />
      </div>
    </header>
  );
}

/** Small SVG pictograms for each stage */
export function StageIcon({ stage, size = 40 }: { stage: number; size?: number }) {
  const s = { width: size, height: size, viewBox: "0 0 40 40" };
  if (stage === 0)
    return (
      <svg {...s} aria-hidden>
        <circle cx="20" cy="22" r="14" fill="hsl(6 84% 54%)" stroke="hsl(252 38% 15%)" strokeWidth="2.5" />
        <path d="M20 8 q4 -6 9 -4 q-3 5 -9 4" fill="hsl(172 58% 40%)" stroke="hsl(252 38% 15%)" strokeWidth="2" />
        <path d="M6 32 L34 10" stroke="hsl(40 70% 97%)" strokeWidth="3" strokeLinecap="round" />
      </svg>
    );
  if (stage === 1)
    return (
      <svg {...s} aria-hidden>
        <rect x="5" y="6" width="30" height="24" rx="6" fill="hsl(262 52% 56%)" stroke="hsl(252 38% 15%)" strokeWidth="2.5" />
        <path d="M12 30 l-2 7 l8 -7" fill="hsl(262 52% 56%)" stroke="hsl(252 38% 15%)" strokeWidth="2.5" strokeLinejoin="round" />
        <text x="20" y="25" textAnchor="middle" fontSize="18" fontWeight="800" fill="hsl(40 70% 97%)">?</text>
      </svg>
    );
  if (stage === 2)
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
