import { randomInt } from "node:crypto";
import { PUZZLE_SIDE } from "@workspace/game-rules";
import type { Puzzle } from "./game-types";

/** [photo, nom, thème] */
export const PUZZLE_BANK: [string, string, string][] = [
  ["q01", "Lion", "Animaux"],
  ["q02", "Girafe", "Animaux"],
  ["q03", "Panda géant", "Animaux"],
  ["q04", "Tigre", "Animaux"],
  ["q05", "Ara rouge", "Animaux"],
  ["q06", "Éléphant d’Afrique", "Animaux"],
  ["q07", "Statue de la Liberté", "Statues"],
  ["q08", "Moaï de l’île de Pâques", "Statues"],
  ["q09", "Sphinx de Gizeh", "Statues"],
  ["q10", "Christ Rédempteur", "Statues"],
  ["q12", "Taj Mahal", "Monuments"],
  ["q13", "Tour Eiffel", "Monuments"],
  ["q14", "Colisée", "Monuments"],
  ["q15", "Grande mosquée de Djenné", "Monuments"],
  ["q16", "Opéra de Sydney", "Monuments"],
  ["q17", "Chichén Itzá", "Monuments"],
  ["q18", "Volkswagen Coccinelle", "Voitures"],
  ["q19", "Citroën 2CV", "Voitures"],
  ["q20", "Ford Mustang", "Voitures"],
  ["q22", "Ferrari F40", "Voitures"],
];

/** Une image au hasard, pièces mélangées : aucune n'est à sa place au départ. */
export function pickPuzzle(): Puzzle {
  const [id, name, category] = PUZZLE_BANK[randomInt(PUZZLE_BANK.length)]!;
  const start = Array.from({ length: PUZZLE_SIDE ** 2 }, (_, i) => i);
  do {
    for (let i = start.length - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      [start[i], start[j]] = [start[j]!, start[i]!];
    }
  } while (start.some((piece, slot) => piece === slot));
  return { image: `puzzle/${id}.jpg`, name, category, start };
}
