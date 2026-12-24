import type { Settings } from "@workspace/game-rules";
import type { Puzzle } from "./game-types";
import { freshFirst, shuffle } from "./game-bank";

/** [photo, name, English name, theme, African subject?] */
export const PUZZLE_BANK: [string, string, string, string, boolean?][] = [
  ["q01", "Lion", "Lion", "Animaux", true],
  ["q02", "Girafe", "Giraffe", "Animaux", true],
  ["q03", "Panda géant", "Giant panda", "Animaux"],
  ["q04", "Tigre", "Tiger", "Animaux"],
  ["q05", "Ara rouge", "Scarlet macaw", "Animaux"],
  ["q06", "Éléphant d’Afrique", "African elephant", "Animaux", true],
  ["q07", "Statue de la Liberté", "Statue of Liberty", "Statues"],
  ["q08", "Moaï de l’île de Pâques", "Easter Island moai", "Statues"],
  ["q09", "Sphinx de Gizeh", "Great Sphinx of Giza", "Statues", true],
  ["q10", "Christ Rédempteur", "Christ the Redeemer", "Statues"],
  ["q12", "Taj Mahal", "Taj Mahal", "Monuments"],
  ["q13", "Tour Eiffel", "Eiffel Tower", "Monuments"],
  ["q14", "Colisée", "Colosseum", "Monuments"],
  ["q15", "Grande mosquée de Djenné", "Great Mosque of Djenné", "Monuments", true],
  ["q16", "Opéra de Sydney", "Sydney Opera House", "Monuments"],
  ["q17", "Chichén Itzá", "Chichén Itzá", "Monuments"],
  ["q18", "Volkswagen Coccinelle", "Volkswagen Beetle", "Voitures"],
  ["q19", "Citroën 2CV", "Citroën 2CV", "Voitures"],
  ["q20", "Ford Mustang", "Ford Mustang", "Voitures"],
  ["q22", "Ferrari F40", "Ferrari F40", "Voitures"],
  ["q23", "Zèbre", "Zebra", "Animaux", true],
  ["q24", "Manchot royal", "King penguin", "Animaux"],
  ["q25", "Koala", "Koala", "Animaux"],
  ["q26", "Hippopotame", "Hippopotamus", "Animaux", true],
  ["q27", "Tortue verte", "Green sea turtle", "Animaux"],
  ["q28", "Caméléon panthère", "Panther chameleon", "Animaux", true],
  ["q29", "Flamants roses", "Flamingos", "Animaux", true],
  ["q30", "Paon bleu", "Indian peafowl", "Animaux"],
  ["q31", "Gorille des montagnes", "Mountain gorilla", "Animaux", true],
  ["q32", "Masque de Toutânkhamon", "Mask of Tutankhamun", "Statues", true],
  ["q33", "Machu Picchu", "Machu Picchu", "Monuments"],
  ["q34", "Pétra", "Petra", "Monuments"],
  ["q35", "Angkor Vat", "Angkor Wat", "Monuments"],
  ["q36", "Pyramide de Khéops", "Great Pyramid of Giza", "Monuments", true],
  ["q37", "Temples d’Abou Simbel", "Abu Simbel temples", "Monuments", true],
  ["q38", "Église Saint-Georges de Lalibela", "Church of Saint George, Lalibela", "Monuments", true],
  ["q39", "Château de Neuschwanstein", "Neuschwanstein Castle", "Monuments"],
  ["q40", "Golden Gate", "Golden Gate Bridge", "Monuments"],
  ["q41", "Big Ben", "Big Ben", "Monuments"],
  ["q42", "Grande Muraille de Chine", "Great Wall of China", "Monuments"],
  ["q43", "Kilimandjaro", "Kilimanjaro", "Paysages", true],
  ["q44", "Mont Fuji", "Mount Fuji", "Paysages"],
  ["q45", "Allée des baobabs", "Avenue of the Baobabs", "Paysages", true],
  ["q46", "Chutes Victoria", "Victoria Falls", "Paysages", true],
  ["q47", "Porsche 911", "Porsche 911", "Voitures"],
  ["q48", "Mini", "Mini", "Voitures"],
];
const THEMES_EN: Record<string, string> = { Animaux: "Animals", Statues: "Statues", Monuments: "Monuments", Voitures: "Cars", Paysages: "Landscapes" };
const forEdition = (s: Settings) => (s.edition === "africa" ? PUZZLE_BANK.filter((entry) => entry[4]) : PUZZLE_BANK);
const path = (id: string) => `puzzle/${id}.jpg`;

/** One photo not seen lately, pieces shuffled: none starts in its place. */
export function pickPuzzle(s: Settings, side: number, recent: readonly string[] = []): Puzzle {
  const [id, name, english, theme] = freshFirst(forEdition(s), (entry) => `z:${entry[0]}`, recent)[0]!;
  let start: number[];
  do start = shuffle(Array.from({ length: side ** 2 }, (_, i) => i)); while (start.some((piece, slot) => piece === slot));
  return { id: `z:${id}`, image: path(id), name: s.lang === "en" ? english : name, category: s.lang === "en" ? THEMES_EN[theme] ?? theme : theme, start };
}
/** Different photos for the memory cards, African ones first for the Africa edition. */
export function pickPhotos(count: number, s: Settings) {
  return [...new Set([...shuffle(forEdition(s)), ...shuffle(PUZZLE_BANK)])].slice(0, count).map((entry) => path(entry[0]));
}
