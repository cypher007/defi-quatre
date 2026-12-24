import { Link } from "wouter";
import { TopBar, StageIcon } from "@/components/brand";
import { gameInfo, seconds } from "@/lib/game";
import { tr } from "@/lib/i18n";
import { DEFAULT_SETTINGS, GAME_IDS, type GameId } from "@workspace/game-rules";
import photoCredits from "@/lib/photo-credits.json";
import puzzleCredits from "@/lib/puzzle-credits.json";
import { ArrowLeft } from "lucide-react";

const timed = () => tr("100 points par bonne réponse, plus un bonus de rapidité de 900 à 0 points selon le temps écoulé. Une seule réponse, impossible de changer. Erreur ou absence de réponse : 0.", "100 points per correct answer, plus a speed bonus from 900 down to 0 as time runs out. One answer only, no changes. Wrong or missing answer: 0.");
const rules = (): Record<GameId, { how: string; score: string }> => ({
  fruits: {
    how: tr("64 fruits jaillissent du bas de l’écran, par vagues de plus en plus serrées. Glissez le doigt à travers. À la souris, un geste vif suffit, sans maintenir le bouton. Le fruit d’or (étoile) vaut 300 points. Le fruit glacé (flocon) ralentit vos fruits pendant 4 secondes.", "64 fruits jump from the bottom of the screen in ever tighter waves. Swipe a finger through them. With a mouse, a quick move is enough, no need to hold the button. The golden fruit (star) is worth 300 points. The frozen fruit (snowflake) slows your fruit down for 4 seconds."),
    score: tr("Raisins +150 ; fraise +120 ; banane +100 ; orange +80 ; pomme +50 ; pastèque +20 ; or +300 ; glacé +50. Le piment, marqué d’une croix blanche sur fond rouge : −100. Le score peut devenir négatif.", "Grapes +150; strawberry +120; banana +100; orange +80; apple +50; watermelon +20; gold +300; frozen +50. The chilli, marked with a white cross on red: −100. Your score can go below zero."),
  },
  quiz: { how: tr("10 questions de culture générale sur tous les continents, écrites par une IA puis relues automatiquement. Si l’IA ne répond pas à temps, des questions de notre réserve prennent le relais. En édition Afrique, elles portent toutes sur le continent. Clic, doigt, ou touches 1-4 / A-D.", "10 general knowledge questions from every continent, written by an AI and checked automatically. If the AI is late, questions from our reserve take over. In the Africa edition they are all about the continent. Click, tap, or keys 1-4 / A-D."), score: timed() },
  dishes: { how: tr("10 photos de plats. Trouvez leur pays d’origine parmi 3 choix.", "10 photos of dishes. Find the country they come from among 3 choices."), score: timed() },
  puzzle: { how: tr("Une photo découpée en 9 pièces (16 en difficile), mélangées de la même façon pour tous. Glissez une pièce sur une autre pour les échanger, ou touchez les deux. Les pièces bien placées portent une coche verte.", "A photo cut into 9 pieces (16 on hard), shuffled the same way for everyone. Drag a piece onto another to swap them, or tap both. Pieces in place carry a green tick."), score: tr("Image terminée : de 2000 points tout de suite à 200 à la dernière seconde. Image incomplète : 0.", "Finished picture: from 2,000 points at once down to 200 at the last second. Unfinished picture: 0.") },
  flags: { how: tr("10 drapeaux, 4 pays possibles. En facile, les plus connus ; en difficile, tous.", "10 flags, 4 possible countries. The best known on easy, all of them on hard."), score: timed() },
  citizen: { how: tr("10 questions sur la démocratie, les droits, l’histoire et le numérique en Afrique. Idéal pour un atelier : les explications se relisent à la fin de l’épreuve.", "10 questions about democracy, rights, history and digital life in Africa. Great for a workshop: the explanations can be read again after the round."), score: timed() },
  math: { how: tr("10 calculs de plus en plus difficiles, 4 résultats possibles.", "10 sums that get harder, 4 possible results."), score: timed() },
  memory: { how: tr("Retournez deux cartes à la fois pour retrouver les paires de photos : 6, 8 ou 10 paires selon le niveau. Tout le monde a le même plateau.", "Turn two cards at a time to find the pairs of photos: 6, 8 or 10 pairs depending on the level. Everyone has the same board."), score: tr("+100 par paire, −15 par erreur (jamais sous zéro). Toutes les paires trouvées : bonus de 1200 à 200 points selon la vitesse.", "+100 per pair, −15 per miss (never below zero). All pairs found: a bonus of 1,200 down to 200 points depending on speed.") },
  words: { how: tr("8 mots mélangés, avec leur thème en indice. Touchez les lettres dans l’ordre ou tapez au clavier. Les essais sont illimités.", "8 jumbled words, with their theme as a hint. Tap the letters in order or type them. Unlimited tries."), score: tr("100 points par mot trouvé, plus un bonus de rapidité de 900 à 0 points.", "100 points per word found, plus a speed bonus from 900 down to 0.") },
});

export default function Help() {
  const all = rules();
  const info = [
    tr("L’hôte choisit quatre jeux sur neuf, leur ordre, le niveau, la langue des questions et l’édition Monde ou Afrique. Les autres joueurs voient ses choix en direct.", "The host picks four games out of nine, their order, the level, the question language and the World or Africa edition. The other players see the choices live."),
    tr("Trois niveaux : le temps par question, la vitesse des fruits, le nombre de pièces et la difficulté des questions changent. Le mode tranquille donne 50 % de temps en plus à tous.", "Three levels: time per question, fruit speed, number of pieces and question difficulty change. Relaxed mode gives everyone 50% more time."),
    tr("Partagez le code à 6 caractères ou le lien d’invitation. Jusqu’à 10 joueurs. Si vous rechargez la page, vous revenez dans la partie.", "Share the 6-character code or the invite link. Up to 10 players. If you reload the page, you are back in the game."),
    tr("Le compte est facultatif. Il enregistre vos résultats, vos records et vos badges. Nous gardons un nom de joueur et un mot de passe chiffré, ni e-mail ni téléphone. Vous pouvez le supprimer à tout moment.", "Accounts are optional. They save your results, records and badges. We keep a player name and a scrambled password, no email or phone. You can delete it at any time."),
    tr("L’image de votre score est fabriquée sur votre appareil. Le lien de défi contient votre pseudo, votre score et les jeux choisis.", "The picture of your score is made on your device. The challenge link holds your nickname, your score and the chosen games."),
    tr("Le haut-parleur coupe tous les sons ; la note coupe seulement la musique.", "The speaker mutes everything; the note only stops the music."),
    tr("Les cadeaux virtuels du podium n’ajoutent pas de points et n’ont aucune valeur monétaire.", "The virtual podium gifts add no points and have no monetary value."),
  ];
  return (
    <div className="min-h-[100dvh]">
      <TopBar />
      <main className="mx-auto max-w-4xl px-4 pb-16">
        <Link href="/" data-testid="link-back" className="focus-ring inline-flex min-h-10 items-center gap-1 rounded-full text-sm font-semibold hover:underline"><ArrowLeft size={14} /> {tr("Accueil", "Home")}</Link>
        <h1 className="mt-3 font-display text-4xl font-extrabold sm:text-5xl">{tr("Règles et barème", "Rules and scoring")}</h1>
        <p className="mt-3 max-w-2xl text-lg text-muted-foreground">{tr("Tout le monde joue les mêmes défis en même temps. Le score final est la somme des quatre épreuves.", "Everyone plays the same challenges at the same time. The final score adds up the four rounds.")}</p>
        <section className="ticket mt-6 p-5">
          <h2 className="font-display text-2xl font-extrabold">{tr("Salons, niveaux et comptes", "Rooms, levels and accounts")}</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5">{info.map((line) => <li key={line}>{line}</li>)}</ul>
        </section>
        <div className="mt-6 space-y-5">
          {GAME_IDS.map((g) => { const game = gameInfo(g); return (
            <article key={g} className="ticket grid gap-4 p-5 sm:grid-cols-[auto_1fr]">
              <div className="grid h-16 w-16 place-items-center rounded-2xl border-2 border-foreground" style={{ background: game.color }}><StageIcon game={g} size={44} /></div>
              <div>
                <h2 className="font-display text-2xl font-extrabold">{game.name} <span className="font-mono text-sm font-normal opacity-70">{seconds(g, DEFAULT_SETTINGS)} s</span></h2>
                <p className="mt-1">{all[g].how}</p>
                <p className="mt-2 rounded-xl bg-muted px-3 py-2 text-sm"><b>{tr("Barème", "Scoring")} :</b> {all[g].score}</p>
              </div>
            </article>
          ); })}
        </div>
        <details className="ticket mt-8 p-5">
          <summary className="cursor-pointer font-display text-xl font-extrabold">{tr("Crédits des photos et drapeaux", "Photo and flag credits")}</summary>
          <p className="mt-2 text-sm">{tr("Photos issues de Wikimedia Commons, redimensionnées et recadrées pour le jeu. Les liens peuvent révéler les réponses !", "Photos from Wikimedia Commons, resized and cropped for the game. The links may give answers away!")} {tr("Drapeaux", "Flags")} : <a className="underline" href="https://github.com/lipis/flag-icons" target="_blank" rel="noreferrer">flag-icons</a> (MIT).</p>
          <ol className="mt-2 list-decimal space-y-1 pl-8 text-sm">
            {[...photoCredits, ...puzzleCredits].map((c) => (
              <li key={c.id}>
                <a className="underline" href={c.source} target="_blank" rel="noreferrer">Photo</a> {tr("par", "by")} {c.author}, {c.licenseUrl ? <a className="underline" href={c.licenseUrl} target="_blank" rel="noreferrer">{c.license}</a> : c.license}
              </li>
            ))}
          </ol>
        </details>
      </main>
    </div>
  );
}
