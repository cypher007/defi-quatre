import type { Settings } from "@workspace/game-rules";
import type { Question } from "./game-types";
import { freshFirst, shuffle } from "./game-bank";
import { countryName } from "./game-flags";

type Region = "Afrique" | "Europe" | "Asie" | "Amériques" | "Océanie";
/** [photo, name, country of origin, two wrong countries, continent, English name if different]. File names stay neutral. */
type Entry = [string, string, string, string, Region, string?];
export const DISH_BANK: Entry[] = [
  ["p01", "Thiéboudienne", "SN", "CM ET", "Afrique"],
  ["p02", "Attiéké", "CI", "MA KE", "Afrique"],
  ["p03", "Ndolé", "CM", "SN ZA", "Afrique"],
  ["p04", "Injera et ses accompagnements", "ET", "IN MA", "Afrique", "Injera with its toppings"],
  ["p05", "Koshari", "EG", "MX ID", "Afrique"],
  ["p07", "Pâtes à la carbonara", "IT", "FR AR", "Europe", "Pasta carbonara"],
  ["p08", "Paella", "ES", "PE IT", "Europe"],
  ["p09", "Pierogi", "PL", "CN IT", "Europe"],
  ["p10", "Fish and chips", "GB", "FR NO", "Europe"],
  ["p11", "Bouillabaisse", "FR", "PT TH", "Europe"],
  ["p12", "Goulash", "HU", "MX IE", "Europe"],
  ["p13", "Sushis", "JP", "VN NO", "Asie", "Sushi"],
  ["p14", "Pad thaï", "TH", "JP IN", "Asie", "Pad thai"],
  ["p15", "Phở", "VN", "JP PH", "Asie"],
  ["p16", "Bibimbap", "KR", "JP ID", "Asie"],
  ["p17", "Masala dosa", "IN", "ET MX", "Asie"],
  ["p18", "Mansaf", "JO", "MN GR", "Asie"],
  ["p19", "Tacos al pastor (viande à la broche)", "MX", "TR GR", "Amériques", "Tacos al pastor (spit-grilled meat)"],
  ["p20", "Ceviche", "PE", "ES JP", "Amériques"],
  ["p21", "Feijoada", "BR", "JM IN", "Amériques"],
  ["p22", "Poutine", "CA", "BE US", "Amériques"],
  ["p24", "Hāngī", "NZ", "PE ZA", "Océanie"],
  ["p25", "Lamington", "AU", "AT CA", "Océanie"],
  ["p26", "Poulet yassa", "SN", "KE MG", "Afrique", "Chicken yassa"],
  ["p27", "Suya", "NG", "JP TR", "Afrique"],
  ["p28", "Waakye", "GH", "CU IN", "Afrique"],
  ["p29", "Tajine", "MA", "GR IN", "Afrique"],
  ["p30", "Pastilla", "MA", "GR UA", "Afrique"],
  ["p31", "Brik", "TN", "MX IN", "Afrique"],
  ["p32", "Bunny chow", "ZA", "IN GB", "Afrique"],
  ["p33", "Bobotie", "ZA", "GR AU", "Afrique"],
  ["p34", "Kitfo", "ET", "SN PE", "Afrique"],
  ["p35", "Cachupa", "CV", "MX PH", "Afrique"],
  ["p36", "Poulet à la moambe", "AO", "MA IN", "Afrique", "Moambe chicken"],
  ["p37", "Rolex (chapati roulé aux œufs)", "UG", "MX TR", "Afrique", "Rolex (chapati rolled with eggs)"],
  ["p38", "Mafé", "ML", "MZ IN", "Afrique"],
  ["p39", "Romazava", "MG", "MA PE", "Afrique"],
  ["p40", "Matapa", "MZ", "IN BR", "Afrique"],
  ["p41", "Moussaka", "GR", "FR MX", "Europe"],
  ["p42", "Fondue au fromage", "CH", "ES SE", "Europe", "Cheese fondue"],
  ["p43", "Wiener Schnitzel", "AT", "JP PT", "Europe"],
  ["p44", "Currywurst", "DE", "US IN", "Europe"],
  ["p45", "Moules-frites", "BE", "GR IE", "Europe", "Mussels and chips"],
  ["p46", "Pastéis de nata", "PT", "DK FR", "Europe"],
  ["p47", "Bortsch", "UA", "TH PT", "Europe", "Borscht"],
  ["p48", "Khatchapouri", "GE", "IT MX", "Europe", "Khachapuri"],
  ["p49", "Pizza napolitaine", "IT", "GR AR", "Europe", "Neapolitan pizza"],
  ["p50", "Canard laqué de Pékin", "CN", "FR TH", "Asie", "Peking duck"],
  ["p51", "Xiaolongbao", "CN", "PL PH", "Asie"],
  ["p52", "Rendang", "ID", "ET MX", "Asie"],
  ["p53", "Nasi goreng", "ID", "ES CN", "Asie"],
  ["p54", "Adobo", "PH", "HU KR", "Asie"],
  ["p55", "Momos", "NP", "IT JP", "Asie", "Momo"],
  ["p56", "Döner kebab", "TR", "MX BR", "Asie"],
  ["p57", "Amok", "KH", "PH NG", "Asie"],
  ["p58", "Tom yum", "TH", "MX JP", "Asie"],
  ["p59", "Bánh mì", "VN", "US PH", "Asie"],
  ["p60", "Ramen", "JP", "VN KR", "Asie"],
  ["p61", "Crabe au piment", "SG", "JM PT", "Asie", "Chilli crab"],
  ["p62", "Buuz", "MN", "JP PL", "Asie"],
  ["p63", "Asado", "AR", "ZA TR", "Amériques"],
  ["p64", "Pupusas", "SV", "MA IN", "Amériques"],
  ["p65", "Bandeja paisa", "CO", "PT PH", "Amériques"],
  ["p66", "Ropa vieja", "CU", "HU IN", "Amériques"],
  ["p67", "Poulet jerk", "JM", "CN MA", "Amériques", "Jerk chicken"],
  ["p68", "Griot", "HT", "ES KE", "Amériques"],
  ["p69", "Gumbo", "US", "IN CI", "Amériques"],
  ["p70", "Pabellón criollo", "VE", "GH ES", "Amériques"],
  ["p71", "Mole poblano", "MX", "ET IN", "Amériques"],
  ["p72", "Salteñas", "BO", "GB MA", "Amériques"],
];
export const DISH_COUNT = 10;
const idOf = (entry: Entry) => `d:${entry[0]}`;

/** Ten dishes: two per large continent, one from Oceania and one at random; or five African ones for the Africa edition. */
export function pickDishes(s: Settings, recent: readonly string[] = []): Question[] {
  const bank = freshFirst(DISH_BANK, idOf, recent), africa = s.edition === "africa";
  const chosen = africa ? bank.filter((entry) => entry[4] === "Afrique").slice(0, DISH_COUNT)
    : (["Afrique", "Europe", "Asie", "Amériques", "Océanie"] as const).flatMap((region) => bank.filter((entry) => entry[4] === region).slice(0, region === "Océanie" ? 1 : 2));
  chosen.push(...bank.filter((entry) => !chosen.includes(entry)).slice(0, DISH_COUNT - chosen.length));
  return shuffle(chosen).map(([id, name, origin, others, , english]) => {
    const codes = shuffle([origin, ...others.split(" ")]);
    return { id: `d:${id}`, image: `plats/${id}.jpg`, name: s.lang === "en" ? english ?? name : name, options: codes.map((c) => countryName(c, s.lang)), correct: codes.indexOf(origin) };
  });
}
