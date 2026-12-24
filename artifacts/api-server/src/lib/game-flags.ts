import { createHash, randomInt } from "node:crypto";
import type { Lang, Settings } from "@workspace/game-rules";
import type { Question } from "./game-types";
import { freshFirst, shuffle } from "./game-bank";

/** Countries by continent, best known first. File names come from flagImage(), so they give nothing away. */
export const FLAGS: Record<string, string> = {
  Afrique: "SN MA DZ TN EG ZA NG CI CM GH KE ML ET CD RW BF BJ TG GN MR NE TD GA CG AO MZ TZ UG ZM ZW BW NA MG MU SC CV GM GW SL LR LY SD SS SO DJ ER BI MW LS SZ KM ST CF GQ",
  Europe: "FR DE IT ES GB PT BE CH SE GR NL NO PL IE UA DK FI AT CZ HU RO HR IS RS BG SK SI AL EE LV LT",
  Asie: "JP CN IN KR TR SA ID TH VN PK IR LB QA PH MY NP KZ GE LK BD KH MN JO AE SG LA BT",
  Amériques: "BR US CA AR MX JM CU CL CO PE UY HT VE BO EC PA CR DO PY TT BB BS GT HN",
  Océanie: "AU NZ FJ PG WS TO VU SB KI",
};
/** Flags too alike to be offered together at phone size. */
const ALIKE = ["TD RO", "ID PL", "NL HR", "AU NZ", "IE CI", "ML GN SN", "NO IS", "SI SK RS", "VE CO EC", "IT MX", "HN GT", "HU IT", "BG HU", "BD JP", "LV AT", "PY NL", "CU CL", "MR PK", "TN TR", "US LR MY"].map((s) => s.split(" "));
const alike = (a: string, b: string) => ALIKE.some((group) => group.includes(a) && group.includes(b));
const names = { fr: new Intl.DisplayNames(["fr"], { type: "region" }), en: new Intl.DisplayNames(["en"], { type: "region" }) };
export const countryName = (code: string, lang: Lang) => names[lang].of(code) ?? code;

export const flagImage = (code: string) => `flags/${createHash("sha256").update(`flag:${code}`).digest("hex").slice(0, 10)}.webp`;

export function pickFlags(s: Settings, recent: readonly string[]): Question[] {
  const depth = { easy: 0.4, normal: 0.75, hard: 1 }[s.difficulty];
  const pools = Object.entries(FLAGS).filter(([region]) => s.edition !== "africa" || region === "Afrique").map(([region, list]) => {
    const codes = list.split(" ");
    return { region, codes, playable: codes.slice(0, Math.ceil(codes.length * (region === "Afrique" && s.edition === "africa" ? Math.max(depth, 0.5) : depth))) };
  });
  const take = (region: string) => (s.edition === "africa" ? 10 : { Afrique: 3, Océanie: 1 }[region] ?? 2);
  return shuffle(pools.flatMap(({ region, codes, playable }) =>
    freshFirst(playable, (c) => `f:${c}`, recent).slice(0, take(region)).map((code) => {
      // Beginners compare very different countries; others get neighbours.
      const others = s.difficulty === "easy" && pools.length > 1 ? pools[randomInt(pools.length)]!.playable : codes;
      const wrong: string[] = [];
      for (const c of shuffle([...new Set([...others, ...codes])])) if (c !== code && wrong.length < 3 && !alike(c, code)) wrong.push(c);
      const options = shuffle([code, ...wrong]);
      return { id: `f:${code}`, image: flagImage(code), options: options.map((c) => countryName(c, s.lang)), correct: options.indexOf(code), name: countryName(code, s.lang) };
    })));
}
