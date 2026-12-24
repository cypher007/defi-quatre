import { randomInt } from "node:crypto";
import { questionCount, type Lang, type Settings } from "@workspace/game-rules";
import type { Question } from "./game-types";
import { freshFirst, shuffle } from "./game-bank";

/** Theme: words. No accents, five to nine letters, so every keyboard can type them. */
const WORDS: Record<Lang, Record<string, string>> = {
  fr: {
    Animal: "GIRAFE CHAMEAU PANTHERE TORTUE GAZELLE REQUIN DAUPHIN PERROQUET CROCODILE AUTRUCHE SINGE",
    Fruit: "MANGUE PAPAYE CITRON ANANAS BANANE ORANGE GOYAVE CERISE RAISIN",
    Pays: "SENEGAL MAROC GABON KENYA ANGOLA BRESIL CANADA ESPAGNE TUNISIE RWANDA",
    Maison: "FENETRE CUISINE BALCON ESCALIER LAMPE TABLE JARDIN COUSSIN",
    Musique: "GUITARE TAMBOUR TROMPETTE CONCERT CHANSON RYTHME VIOLON",
    Citoyen: "LIBERTE JUSTICE SCRUTIN MAIRIE ELECTION PEUPLE DROITS CITOYEN VOTER",
    Ville: "MARCHE TAXI AVENUE MUSEE HOPITAL TROTTOIR STADE QUARTIER",
    Nature: "MONTAGNE FLEUVE DESERT SAVANE FORET VOLCAN OCEAN CASCADE",
  },
  en: {
    Animal: "GIRAFFE LEOPARD TORTOISE GAZELLE DOLPHIN PARROT CROCODILE OSTRICH MONKEY RABBIT",
    Fruit: "MANGO PAPAYA BANANA ORANGE CHERRY COCONUT AVOCADO APRICOT",
    Country: "SENEGAL MOROCCO GABON KENYA ANGOLA BRAZIL CANADA TUNISIA RWANDA GHANA",
    Home: "WINDOW KITCHEN BALCONY CUSHION GARDEN BEDROOM MIRROR CURTAIN",
    Music: "GUITAR TRUMPET CONCERT RHYTHM VIOLIN MELODY SINGER",
    Citizen: "FREEDOM JUSTICE BALLOT ELECTION PEOPLE RIGHTS CITIZEN COUNCIL",
    City: "MARKET AVENUE MUSEUM HOSPITAL STATION STADIUM LIBRARY BRIDGE",
    Nature: "MOUNTAIN RIVER DESERT SAVANNA FOREST VOLCANO OCEAN ISLAND",
  },
};
const LENGTHS = { easy: [4, 6], normal: [5, 8], hard: [7, 9] } as const;
function scramble(word: string) {
  let out = word;
  while (out === word) out = shuffle([...word]).join("");
  return out;
}
export const allWords = (lang: Lang) => Object.entries(WORDS[lang]).flatMap(([theme, list]) => list.split(" ").map((word) => ({ theme, word })));
export function pickWords(s: Settings, recent: readonly string[]): Question[] {
  const [min, max] = LENGTHS[s.difficulty];
  return freshFirst(allWords(s.lang).filter(({ word }) => word.length >= min && word.length <= max), (w) => `w:${w.word}`, recent)
    .slice(0, questionCount("words")).map(({ theme, word }) => ({ id: `w:${word}`, category: theme, letters: scramble(word), answer: word, name: word, options: [], correct: 1 }));
}

/** Ten sums that get harder, with believable wrong answers. */
export function pickSums(s: Settings): Question[] {
  const r = (a: number, b: number) => randomInt(a, b + 1), step = { easy: 0, normal: 1, hard: 2 }[s.difficulty];
  return Array.from({ length: questionCount("math") }, (_, i) => {
    const tier = Math.min(3, step + Math.floor(i / 4));
    const kind = tier === 0 ? r(0, 1) : tier === 3 ? r(1, 4) : r(0, 3), top = [12, 40, 90, 150][tier]!;
    let text = "", value = 0;
    if (kind === 0) { const a = r(3, top), b = r(3, top); text = `${a} + ${b}`; value = a + b; }
    else if (kind === 1) { const b = r(2, top), a = b + r(2, top); text = `${a} − ${b}`; value = a - b; }
    else if (kind === 2) { const a = r(3, 6 + tier * 3), b = r(3, 9 + tier); text = `${a} × ${b}`; value = a * b; }
    else if (kind === 3) { const b = r(3, 6 + tier * 2), q = r(3, 9 + tier); text = `${b * q} ÷ ${b}`; value = q; }
    else { const a = r(3, 9), b = r(3, 9), c = r(4, 30); text = `${a} × ${b} + ${c}`; value = a * b + c; }
    const values = new Set([value]);
    for (const d of shuffle([1, -1, 2, -2, 10, -10, 3, -3])) if (values.size < 4 && value + d > 0) values.add(value + d);
    const options = shuffle([...values]);
    return { text: `${text} = ?`, options: options.map(String), correct: options.indexOf(value), name: `${text} = ${value}` };
  });
}
