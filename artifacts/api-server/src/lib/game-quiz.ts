import { openai } from "@workspace/integrations-openai-ai-server";
import { batchProcess } from "@workspace/integrations-openai-ai-server/batch";
import { z } from "zod";
import type { Question } from "./game-types";
import { GameError } from "./game-types";
import { logger } from "./logger";

const quizSchema = z.object({ questions: z.array(z.object({
  text:z.string().min(5).max(250), options:z.array(z.string().min(1).max(100)).length(4),
  category:z.string().min(1).max(50), correct:z.number().int().min(0).max(3),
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
          messages:[{role:"system",content:"Tu écris un quiz fiable et divertissant en français pour un jeu familial. Réponds uniquement en JSON avec {questions:[{text,options:[4 chaînes distinctes],category,correct:index entier 0..3,explanation}]}. Exactement 10 questions variées de culture générale, sciences, logique, géographie, histoire, arts et sport. Difficulté accessible mais stimulante. Faits stables uniquement, pas d'actualité, pas d'ambiguïté. Répartis les bonnes réponses entre les indices. Vérifie chaque réponse. Ne cite aucune marque de quiz."},
            {role:"user",content:`Crée une nouvelle série de 10 questions différentes. Variation ${Date.now()}.`}],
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
