import { openai } from "@workspace/integrations-openai-ai-server";
import { batchProcess } from "@workspace/integrations-openai-ai-server/batch";
import { z } from "zod";
import type { Question } from "./game-types";
import { GameError } from "./game-types";
import { logger } from "./logger";

const sportsCategories = ["Football", "Basketball", "Tennis", "Athlétisme", "Natation", "Cyclisme", "Rugby", "Handball", "Volleyball", "Sports de combat", "Jeux olympiques", "Autres sports"] as const;
export const isSportsQuiz = (questions: Question[]) => questions.length === 10 && questions.every(q => (sportsCategories as readonly string[]).includes(q.category));

const quizSchema = z.object({ questions: z.array(z.object({
  text:z.string().min(5).max(250), options:z.array(z.string().min(1).max(100)).length(4),
  category:z.enum(sportsCategories), correct:z.number().int().min(0).max(3),
  explanation:z.string().min(1).max(300),
})).length(10) });
let pending:Promise<Question[]>|undefined;
let cached:{questions:Question[];created:number}|undefined;

export async function generateQuiz(force=false):Promise<Question[]> {
  if(!force && cached && Date.now()-cached.created<600000) return structuredClone(cached.questions);
  if(pending) return structuredClone(await pending);
  pending=(async()=>{
    try {
      const result=await batchProcess([1],async()=>{
        const response=await openai.chat.completions.create({
          model:"gpt-5.4-mini",max_completion_tokens:8192,
          response_format:{type:"json_object"},
          messages:[{role:"system",content:`Tu écris un quiz EXCLUSIVEMENT SPORTIF, fiable et divertissant, en français pour un jeu familial. Réponds uniquement en JSON avec {questions:[{text,options:[4 chaînes distinctes],category,correct:index entier 0..3,explanation}]}. Exactement 10 questions différentes, réparties sur au moins 5 disciplines ou thèmes sportifs. Chaque question porte directement sur le sport : règles, techniques, équipements, athlètes, compétitions ou histoire sportive. Aucune question hors du domaine sportif : pas de culture générale, sciences, arts ou histoire sans lien sportif direct. La catégorie doit être exactement une de ces valeurs : ${sportsCategories.join(", ")}. Difficulté accessible mais stimulante, question lisible en 10 secondes. Faits sportifs stables uniquement, pas d'actualité, pas de classements actuels, pas d'ambiguïté. Répartis les bonnes réponses entre les indices. Vérifie chaque réponse. Ne cite aucune marque de quiz.`},
            {role:"user",content:`Crée une nouvelle série de 10 questions uniquement sur le sport, variées entre plusieurs disciplines. Variation ${Date.now()}.`}],
        },{timeout:45000});
        return quizSchema.parse(JSON.parse(response.choices[0]?.message?.content??"")).questions;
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
