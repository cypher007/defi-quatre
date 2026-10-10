import { useEffect, useState } from "react";
import { Link } from "wouter";
import { Volume2, VolumeX, HelpCircle, Music2 } from "lucide-react";
import { isSoundOn, onSoundChange, setSound, isMusicOn, onMusicChange, setMusic, getAudioStatus, onAudioStatusChange } from "@/lib/sound";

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
  useEffect(() => onMusicChange(setOn), []);
  useEffect(() => onSoundChange(setSoundState), []);
  const active = on && sound;
  return <button data-testid="button-music" onClick={() => {
    if (!active) { setSound(true); setMusic(true); } else setMusic(false);
  }} className={`focus-ring relative grid h-10 w-10 place-items-center knob rounded-full ${active ? "knob-accent" : ""}`}
    aria-label={active ? "Couper la musique de fond" : "Activer la musique de fond"} aria-pressed={active}
    title={active ? "Musique activée" : "Musique coupée"}>
    <Music2 size={18} />
    {!active && <span className="absolute h-0.5 w-6 rotate-45 bg-foreground" />}
  </button>;
}

export function TopBar({ right }: { right?: React.ReactNode }) {
  return (
    <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-4">
      <Link href="/" data-testid="link-home" className="focus-ring flex items-center gap-2 rounded-xl">
        <LogoMark size={38} />
        <span className="font-display text-xl font-extrabold text-3d">Défi Quatre</span>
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
        <circle cx="20" cy="20" r="4" fill="hsl(6 84% 54%)" />
        <path d="M20 20 L36 4" stroke="hsl(252 38% 15%)" strokeWidth="2.5" />
        <path d="M33 3 l4 0 l0 4" fill="none" stroke="hsl(252 38% 15%)" strokeWidth="2.5" />
      </svg>
    );
  return (
    <svg {...s} aria-hidden>
      <rect x="4" y="4" width="32" height="32" rx="5" fill="hsl(44 96% 56%)" stroke="hsl(252 38% 15%)" strokeWidth="2.5" />
      <path d="M10 10 h10 v10 h10 M10 20 v10 h10" fill="none" stroke="hsl(252 38% 15%)" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function PigeonSvg({ size = 40, free = false, x, y }: { size?: number; free?: boolean; x?: number; y?: number }) {
  return (
    <svg x={x} y={y} width={size} height={size} viewBox="0 0 40 40" aria-hidden>
      <ellipse cx="20" cy="25" rx="11" ry="8" fill="hsl(220 12% 62%)" stroke="hsl(252 38% 15%)" strokeWidth="2" />
      <circle cx="27" cy="15" r="6" fill="hsl(220 12% 70%)" stroke="hsl(252 38% 15%)" strokeWidth="2" />
      <path d="M32 15 l5 2 l-5 1.5z" fill="hsl(44 96% 50%)" stroke="hsl(252 38% 15%)" strokeWidth="1.2" />
      <circle cx="28.5" cy="14" r="1.4" fill="hsl(252 38% 15%)" />
      <path d="M24 20 q2 3 5 1" stroke="hsl(172 58% 40%)" strokeWidth="2.4" fill="none" />
      <path d={free ? "M12 22 q-8 -12 2 -14 q2 8 6 12" : "M11 24 q4 -4 10 -1"} fill="hsl(220 12% 55%)" stroke="hsl(252 38% 15%)" strokeWidth="2" />
    </svg>
  );
}
