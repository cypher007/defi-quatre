import { randomInt } from "node:crypto";
import type { Dish } from "./game-types";

/** [photo, nom, pays d'origine, deux distracteurs, continent]. Les noms de fichiers restent neutres. */
type Entry = [string, string, string, [string, string], "Afrique" | "Europe" | "Asie" | "Amériques" | "Océanie"];
export const DISH_BANK: Entry[] = [
  ["p01", "Thiéboudienne", "Sénégal", ["Cameroun", "Éthiopie"], "Afrique"],
  ["p02", "Attiéké", "Côte d’Ivoire", ["Maroc", "Kenya"], "Afrique"],
  ["p03", "Ndolé", "Cameroun", ["Sénégal", "Afrique du Sud"], "Afrique"],
  ["p04", "Injera et ses accompagnements", "Éthiopie", ["Inde", "Maroc"], "Afrique"],
  ["p05", "Koshari", "Égypte", ["Mexique", "Indonésie"], "Afrique"],
  ["p07", "Pâtes à la carbonara", "Italie", ["France", "Argentine"], "Europe"],
  ["p08", "Paella", "Espagne", ["Pérou", "Italie"], "Europe"],
  ["p09", "Pierogi", "Pologne", ["Chine", "Italie"], "Europe"],
  ["p10", "Fish and chips", "Royaume-Uni", ["France", "Norvège"], "Europe"],
  ["p11", "Bouillabaisse", "France", ["Portugal", "Thaïlande"], "Europe"],
  ["p12", "Goulash", "Hongrie", ["Mexique", "Irlande"], "Europe"],
  ["p13", "Sushis", "Japon", ["Vietnam", "Norvège"], "Asie"],
  ["p14", "Pad thaï", "Thaïlande", ["Japon", "Inde"], "Asie"],
  ["p15", "Phở", "Vietnam", ["Japon", "Philippines"], "Asie"],
  ["p16", "Bibimbap", "Corée du Sud", ["Japon", "Indonésie"], "Asie"],
  ["p17", "Masala dosa", "Inde", ["Éthiopie", "Mexique"], "Asie"],
  ["p18", "Mansaf", "Jordanie", ["Mongolie", "Grèce"], "Asie"],
  ["p19", "Tacos al pastor (viande à la broche)", "Mexique", ["Turquie", "Grèce"], "Amériques"],
  ["p20", "Ceviche", "Pérou", ["Espagne", "Japon"], "Amériques"],
  ["p21", "Feijoada", "Brésil", ["Jamaïque", "Inde"], "Amériques"],
  ["p22", "Poutine", "Canada", ["Belgique", "États-Unis"], "Amériques"],
  ["p24", "Hāngī", "Nouvelle-Zélande", ["Pérou", "Afrique du Sud"], "Océanie"],
  ["p25", "Lamington", "Australie", ["Autriche", "Canada"], "Océanie"],
];
export const DISH_COUNT = 10;

function shuffle<T>(items: T[]) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

/** Dix plats : deux par grand continent, un d'Océanie et un tiré au sort. */
export function pickDishes(): Dish[] {
  const bank = shuffle(DISH_BANK);
  const chosen = (["Afrique", "Europe", "Asie", "Amériques", "Océanie"] as const)
    .flatMap((region) => bank.filter((entry) => entry[4] === region).slice(0, region === "Océanie" ? 1 : 2));
  chosen.push(...bank.filter((entry) => !chosen.includes(entry)).slice(0, DISH_COUNT - chosen.length));
  return shuffle(chosen).map(([id, name, origin, others]) => {
    const options = shuffle([origin, ...others]);
    return { image: `plats/${id}.jpg`, name, options, correct: options.indexOf(origin) };
  });
}
