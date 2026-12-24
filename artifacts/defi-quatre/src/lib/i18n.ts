import type { Lang } from "@workspace/game-rules";

const KEY = "defi4.lang";
function detect(): Lang {
  if (typeof document === "undefined") return "fr";
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "fr" || saved === "en") return saved;
  } catch { /* Private browsing. */ }
  return navigator.language?.toLowerCase().startsWith("en") ? "en" : "fr";
}
let current: Lang = detect();
const listeners = new Set<(lang: Lang) => void>();

export const getLang = () => current;
/** Both texts side by side: nothing can be translated on one side only. */
export const tr = (fr: string, en: string) => (current === "en" ? en : typo(fr));
/** French punctuation never starts a line on its own. */
const typo = (text: string) => text.replace(/ ([:;!?»%])/g, "\u00a0$1").replace(/« /g, "«\u00a0");
export function setLang(lang: Lang) {
  current = lang;
  try { localStorage.setItem(KEY, lang); } catch { /* Private browsing. */ }
  listeners.forEach((fn) => fn(lang));
}
export function onLangChange(fn: (lang: Lang) => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }
export const num = (n: number) => n.toLocaleString(current === "en" ? "en-GB" : "fr-FR");

const CATEGORIES: Record<string, string> = {
  "Géographie": "Geography", "Histoire": "History", "Sciences": "Science", "Arts et littérature": "Arts & literature", "Nature": "Nature",
  "Musique et cinéma": "Music & film", "Sport": "Sport", "Inventions": "Inventions", "Vie quotidienne": "Everyday life",
  "Langues et traditions": "Languages & traditions", "Citoyenneté": "Citizenship", "Numérique": "Digital life",
};
export const categoryLabel = (c = "") => tr(c, CATEGORIES[c] ?? c);
