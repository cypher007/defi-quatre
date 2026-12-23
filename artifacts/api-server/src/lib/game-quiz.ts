import { openai } from "@workspace/integrations-openai-ai-server";
import { batchProcess } from "@workspace/integrations-openai-ai-server/batch";
import type { Question } from "./game-types";
import { GameError } from "./game-types";
import { logger } from "./logger";
import { questionSchema, selectBalanced, quizCategories, quizRegions, QUIZ_QUALITY_VERSION } from "./game-quiz-validation";
import { reviewQuiz } from "./game-quiz-review";
export { isCurrentQuiz } from "./game-quiz-validation";
let pending:Promise<Question[]>|undefined;
let cached:{questions:Question[];created:number}|undefined;

export async function generateQuiz(force=false):Promise<Question[]> {
  if(!force && cached && Date.now()-cached.created<600000) return structuredClone(cached.questions);
  if(pending) return structuredClone(await pending);
  pending=(async()=>{
    try {
      const deadline=Date.now()+105000;
      const result=await batchProcess([1],async()=>{
        // Approved questions accumulate, so one weak item never discards a whole series.
        const approved:Question[]=[];
        for(let attempt=0;attempt<3;attempt++){
        if(Date.now()>=deadline) break;
        // A slow or failed AI call costs one attempt, not the whole generation.
        try{
        const response=await openai.chat.completions.create({
          model:"gpt-5.6-terra",max_completion_tokens:8192,
          response_format:{type:"json_object"},
          messages:[{role:"system",content:`Tu écris un quiz de CULTURE GÉNÉRALE en français, pour toute la famille et tous les niveaux, avec une vision mondiale qui ne privilégie aucun continent ni aucun peuple.
JSON uniquement : {questions:[{text,options:[4 chaînes distinctes],category,region,correct:index entier 0..3,explanation}]}.
Exactement 16 questions. category parmi : ${quizCategories.join(", ")}. region parmi : ${quizRegions.join(", ")} ("Monde" pour un sujet universel). Répartition : 3 Afrique, 3 Amériques, 3 Asie, 3 Europe, 2 Océanie, 2 Monde. Varie les thèmes (au moins 6).
Difficulté : environ la moitié faciles, les autres moyennes, deux un peu plus corsées. Faits célèbres, stables et incontestables : pas de record actuel, de chiffres de population ni de sujet disputé entre pays. Pas de politique ni de religion polémique, aucun cliché.
La question ne contient ni la réponse ni un indice évident. Une seule bonne réponse, choix crédibles. Énoncé court (200 caractères maximum), lisible en quelques secondes, explication brève.`},
            {role:"user",content:`Crée une nouvelle série, originale et variée. Variation ${Date.now()}.`}],
        },{timeout:Math.min(50000,Math.max(1,deadline-Date.now())),maxRetries:0});
        let candidate:unknown;
        try { candidate=JSON.parse(response.choices[0]?.message?.content??""); }
        catch { continue; }
        const items=(candidate as {questions?:unknown})?.questions;
        const valid=(Array.isArray(items)?items:[]).flatMap(item=>{const q=questionSchema.safeParse(item);return q.success?[q.data]:[];});
        if(!valid.length || Date.now()>=deadline) continue;
        approved.push(...await reviewQuiz(valid,Math.min(45000,Math.max(1,deadline-Date.now()))));
        const selected=selectBalanced(approved as (Question&{region:string})[]);
        if(selected) return selected.map(q=>({...q,qualityVersion:QUIZ_QUALITY_VERSION}));
        logger.warn({approved:approved.length},"Not enough approved quiz questions yet");
        }catch(err){logger.warn({error:err instanceof Error?err.message:"unknown"},"Quiz attempt failed");}
        }
        throw new Error("Pas assez de questions validées pour composer le quiz.");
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
