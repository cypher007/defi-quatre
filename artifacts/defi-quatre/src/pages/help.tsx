import { Link } from "wouter";
import { TopBar, StageIcon } from "@/components/brand";
import { STAGES } from "@/lib/game";
import { ArrowLeft } from "lucide-react";

const RULES = [
  {
    how: "Des fruits jaillissent du bas de l'écran toutes les 0,55 s et retombent en 1,8 s. Cliquez dessus ou glissez à travers (souris maintenue ou doigt).",
    score: "Banane : +100 ; pomme : +50 ; raisins : +150 ; pastèque : +20 ; orange : +80 ; fraise : +120. Piment : −100 points ! Les fruits ont des tailles différentes. Chaque cible ne compte qu'une fois et seulement en l'air. Le score peut devenir négatif.",
  },
  {
     how: "10 questions sportives générées par l’IA sur les joueurs et joueuses, records datés, trophées, sélections nationales de football et règles en situation. Quatre choix plausibles, sans donner la bonne réponse dans l’énoncé. 10 secondes par question. Choisissez au clic ou avec les touches 1-4 / A-D. Une seule réponse, impossible de changer.",
     score: "100 points par bonne réponse, plus un bonus de rapidité qui décroît de 900 à 0 points en 10 secondes. Une réponse immédiate vaut 1000 points, après 5 secondes elle vaut 550 points. Mauvaise réponse ou absence de réponse : 0. La correction s'affiche après chaque question.",
  },
  {
     how: "Maintenez le doigt ou le bouton de la souris sur la cible, déplacez la mire pour viser, puis relâchez pour lancer. Au clavier : les flèches déplacent la mire et relâcher Espace ou Entrée lance la fléchette. 10 fléchettes, un court délai entre deux lancers.",
    score: "Score officiel de la cible x10 : secteur simple, triple (anneau intérieur), double (anneau extérieur), 25 pour le bull extérieur, 50 pour le centre.",
  },
  {
     how: "Guidez votre pigeon en glissant le doigt ou la souris sur le labyrinthe : maintenez dans la direction souhaitée pour avancer. Un clic sur une case voisine déplace aussi le pigeon. Les murs bloquent le passage. Les flèches, WASD, ZQSD et le pavé tactile restent disponibles. Ramassez la clé en haut à droite, puis rejoignez la cage en bas à droite pour libérer son compagnon.",
    score: "45 secondes maximum. Libérer le pigeon rapporte jusqu’à 2000 points : le gain diminue de 40 points par seconde écoulée, arrondi au point le plus proche (15 s : 1400 ; 30 s : 800), minimum 200. Sans libération avant la fin : 0 point.",
  },
];

export default function Help() {
  return (
    <div className="min-h-[100dvh]">
      <TopBar />
      <main className="mx-auto max-w-4xl px-4 pb-16">
        <Link href="/" data-testid="link-back" className="focus-ring inline-flex items-center gap-1 rounded-full text-sm font-semibold hover:underline"><ArrowLeft size={14} /> Accueil</Link>
        <h1 className="mt-3 font-display text-5xl font-extrabold">Règles et barème</h1>
        <p className="mt-3 max-w-2xl text-lg text-muted-foreground">
          Tout le monde joue exactement les mêmes défis en même temps. Le score final est la somme des quatre épreuves. Seul l'hôte lance le tournoi (quand tous sont prêts), l'épreuve suivante et la revanche.
        </p>
        <div className="mt-8 space-y-5">
          {STAGES.map((s, i) => (
            <article key={i} className="ticket rise grid gap-4 p-5 sm:grid-cols-[auto_1fr]" style={{ animationDelay: `${i * 70}ms` }}>
              <div className="grid h-16 w-16 place-items-center rounded-2xl border-2 border-foreground" style={{ background: s.color }}><StageIcon stage={i} size={44} /></div>
              <div>
                <h2 className="font-display text-2xl font-extrabold">{i + 1}. {s.name} <span className="font-mono text-sm font-normal opacity-60">{s.duration} s</span></h2>
                <p className="mt-1">{RULES[i].how}</p>
                <p className="mt-2 rounded-xl bg-muted px-3 py-2 text-sm"><b>Barème :</b> {RULES[i].score}</p>
              </div>
            </article>
          ))}
        </div>
        <section className="ticket mt-8 p-5">
          <h2 className="font-display text-2xl font-extrabold">Salons et connexion</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>Créez un salon et partagez le code à 6 caractères ou le lien d'invitation. Jusqu'à 4 joueurs.</li>
            <li>Pas de compte : votre place est gardée dans cet onglet. Rechargez la page, vous revenez dans la partie.</li>
            <li>Un compte à rebours de 3 secondes, synchronisé sur l'horloge du serveur, précède chaque épreuve.</li>
            <li>La musique et les effets sonores démarrent au premier clic ou toucher. Le haut-parleur coupe tous les sons ; la note musicale coupe uniquement la musique de fond. Vos préférences sont conservées.</li>
            <li>Des applaudissements et un jingle célèbrent chaque fin d'épreuve et le podium final. Le son se met en pause quand l'onglet est masqué.</li>
            <li>À chaque classement d'épreuve et au classement final : les deux premiers à 4 joueurs reçoivent un cadeau virtuel ; à 2 joueurs, seul le gagnant en reçoit un. Le gagnant reçoit un Trophée Champion, le deuxième un Cristal du podium. Ces cadeaux n'ajoutent pas de points et n'ont aucune valeur monétaire.</li>
          </ul>
        </section>
      </main>
    </div>
  );
}
