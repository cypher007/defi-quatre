import { Link } from "wouter";
import { TopBar, StageIcon } from "@/components/brand";
import { STAGES } from "@/lib/game";
import { ArrowLeft } from "lucide-react";

const RULES = [
  {
    how: "Des fruits jaillissent du bas de l'écran toutes les 0,55 s et retombent en 1,8 s. Cliquez dessus ou glissez à travers (souris maintenue ou doigt).",
    score: "10 points par fruit tranché. Chaque fruit ne compte qu'une fois et seulement tant qu'il est en l'air.",
  },
  {
    how: "10 questions, 20 secondes chacune. Choisissez une réponse au clic ou avec les touches 1-4 / A-D. Une seule réponse par question, impossible de changer.",
    score: "50 points par bonne réponse, plus un bonus de vitesse jusqu'à 50 points. La correction s'affiche après chaque question.",
  },
  {
    how: "La mire se balade sur la cible. Cliquez, touchez ou appuyez sur Espace pour lancer. 10 fléchettes, un court délai entre deux lancers.",
    score: "Score officiel de la cible x10 : secteur simple, triple (anneau intérieur), double (anneau extérieur), 25 pour le bull extérieur, 50 pour le centre.",
  },
  {
    how: "Déplacez-vous avec les flèches, WASD, ZQSD ou le pavé tactile. Ramassez la clé en haut à droite, puis rejoignez la cage du pigeon en bas à droite.",
    score: "1000 points moins 8 points par seconde écoulée, minimum 100 points si vous libérez le pigeon.",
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
            <li>Le son se coupe avec le bouton haut-parleur en haut à droite.</li>
          </ul>
        </section>
      </main>
    </div>
  );
}
