import { openai } from "@workspace/integrations-openai-ai-server";
import { batchProcess } from "@workspace/integrations-openai-ai-server/batch";
import type { Question } from "./game-types";
import { GameError } from "./game-types";
import { logger } from "./logger";
import { quizSchema, sportsCategories, QUIZ_QUALITY_VERSION } from "./game-quiz-validation";
import { reviewQuiz } from "./game-quiz-review";
import { SPORTS_FACTS } from "./game-quiz-facts";
export { isSportsQuiz } from "./game-quiz-validation";
let pending:Promise<Question[]>|undefined;
let cached:{questions:Question[];created:number}|undefined;

export async function generateQuiz(force=false):Promise<Question[]> {
  if(!force && cached && Date.now()-cached.created<600000) return structuredClone(cached.questions);
  if(pending) return structuredClone(await pending);
  pending=(async()=>{
    try {
      const deadline=Date.now()+105000;
      const result=await batchProcess([1],async()=>{
        let feedback="";
        // Batch retries cover rate limits, not rejected content. Regenerate explicitly.
        for(let attempt=0;attempt<3;attempt++){
        if(Date.now()>=deadline) throw new Error("Délai de génération du quiz dépassé.");
        const response=await openai.chat.completions.create({
          model:"gpt-5.6-terra",max_completion_tokens:8192,
          response_format:{type:"json_object"},
          messages:[{role:"system",content:`Tu écris un quiz EXCLUSIVEMENT SPORTIF en français, pour des amateurs de sport qui veulent de vrais défis intéressants, pas des questions d'initiation.
JSON uniquement : {questions:[{text,options:[4 chaînes distinctes],category,correct:index entier 0..3,explanation}]}. Exactement 10 questions, 4 choix crédibles et homogènes, une seule réponse incontestable. Pour un trophée, propose quatre trophées du même sport ; pour un athlète, quatre athlètes de la même discipline ; pour une performance, des valeurs proches ; pour une règle, quatre décisions plausibles de l'arbitre, pas des sanctions sans rapport. Catégories autorisées : ${sportsCategories.join(", ")}.
Répartition souhaitée : 2 questions sur des joueurs/joueuses célèbres et leurs exploits, 2 sur des records sportifs précis, 2 sur des trophées ou palmarès, 2 sur les sélections nationales de football (CAN, Coupe du monde, Euro, Copa América), 2 sur des règles intéressantes en situation concrète. Environ la moitié des questions sur le football, le reste sur au moins deux autres sports. Mélange sport féminin et masculin.
Évite ABSOLUMENT les banalités : nombre de joueurs sur le terrain, équipement pour protéger la tête, gants de boxe, nage sur le dos, définition du sprint ou valeur d'un tir dont le nom donne déjà la réponse.
La question ne doit contenir NI la bonne réponse NI une reformulation qui la révèle. Si la réponse est un nom de joueur, d'équipe, de pays ou de trophée, ne mentionne pas ce nom dans la question. Si elle est un nombre, ne donne ce nombre ni en chiffres ni en lettres. Ne demande jamais de reconnaître un mot déjà présent. Pas d'indice évident, de jeu de mots, de choix absurdes, de "toutes les réponses" ou "aucune réponse".
Faits vérifiables et stables : pour les records/palmarès, précise l'épreuve, le genre et l'année ou l'édition quand nécessaire ; préfère un record réalisé lors d'un événement daté plutôt que "le record actuel". Distingue buts en phase finale/qualifications, trophées individuels/collectifs, compétitions masculines/féminines. N'invente jamais un exploit. En cas de doute, choisis un autre fait connu.
Pour cette série, utilise EXCLUSIVEMENT les repères ci-dessous pour le fait évalué. Ne combine pas deux événements différents, ne transforme pas les dates ou les exploits, n'ajoute pas de statistique non fournie. Choisis dix faits différents et reformule-les en questions originales sans révéler la réponse. Les mauvaises options peuvent être d'autres sportifs, pays ou valeurs plausibles, mais pas une deuxième réponse vraie. Un record peut demander le nom de l'athlète OU sa performance, jamais les deux. Un trophée officiel peut demander son nom ou le lauréat de l'édition indiquée.
REPÈRES SPORTIFS : ${SPORTS_FACTS}
Difficulté intermédiaire, stimulante mais accessible. Une question de culture sportive peut demander de reconnaître un fait précis ; n'invente pas une énigme de raisonnement. Énoncé autonome : aucun "cette sélection", "l'Australien", "la référence" ou "moisson de titres" sans contexte suffisant. Donne la compétition, l'édition et les indices factuels nécessaires à une réponse unique, sauf l'information demandée elle-même. Texte court lisible en 10 secondes (maximum 250 caractères), explication factuelle courte après correction. Varie les indices des bonnes réponses. Relis chaque question avec sa bonne réponse avant de livrer pour supprimer toute fuite ou ambiguïté. Ne cite aucune marque de quiz.`},
            {role:"user",content:`Crée une nouvelle série de 10 questions captivantes sur joueurs, records datés, trophées, équipes nationales et règles concrètes. Aucun énoncé ne doit dévoiler sa bonne réponse. Variation ${Date.now()}. ${feedback}`}],
        },{timeout:Math.min(45000,Math.max(1,deadline-Date.now())),maxRetries:0});
        let candidate:unknown;
        try { candidate=JSON.parse(response.choices[0]?.message?.content??""); }
        catch { feedback="La précédente tentative n’était pas du JSON valide. Respecte exactement le format demandé.";continue; }
        const parsed=quizSchema.safeParse(candidate);
        if(parsed.success) {
          if(Date.now()>=deadline) throw new Error("Délai d’audit du quiz dépassé.");
          const issues=await reviewQuiz(parsed.data.questions,Math.min(40000,Math.max(1,deadline-Date.now())));
          if(issues.length===0) return parsed.data.questions.map(q=>({...q,qualityVersion:QUIZ_QUALITY_VERSION}));
          logger.warn({issues},"Quiz quality audit rejected a candidate");
          feedback=`La précédente série a échoué à l’audit factuel. Remplace entièrement les questions problématiques par des faits sûrs. Défauts : ${issues.join("; ")}. Voici la série refusée pour comprendre ces défauts : ${JSON.stringify(parsed.data.questions)}. Produis une nouvelle série complète et sans ces problèmes.`;
          continue;
        }
        logger.warn({issues:parsed.error.issues.map(issue=>({path:issue.path,message:issue.message}))},"Quiz structure rejected a candidate");
        feedback=`Série précédente refusée. Recrée une série complète en corrigeant ces défauts : ${parsed.error.issues.slice(0,8).map(issue=>`${issue.path.join(".")} : ${issue.message}`).join("; ")}. Remplace les questions refusées par d’autres faits intéressants, ne répète pas ces défauts.`;
        }
        throw new Error("Le quiz sportif a été refusé après trois contrôles de qualité.");
      },{concurrency:1,retries:2});
      cached={questions:result[0]!,created:Date.now()};
      return result[0]!;
    } catch(err) {
      logger.error({error:err instanceof Error?err.message:"Quiz generation failed"},"Quiz generation failed");
      throw new GameError("Le quiz IA n’a pas pu être généré. Réessayez dans quelques instants.",503);
    }
  })();
  try{return structuredClone(await pending);}finally{pending=undefined;}
}
