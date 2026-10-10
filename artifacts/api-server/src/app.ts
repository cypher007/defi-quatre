import express, { type Express } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";
import { GameError } from "./lib/game-types";

const app: Express = express();

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0]?.replace(/(\/game\/rooms\/[^/]+\/)[a-f0-9]{64}$/, "$1[session]"),
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api", router);
app.use((err:unknown, req:express.Request, res:express.Response, _next:express.NextFunction) => {
  if(err instanceof GameError) {res.status(err.status).json({error:err.message});return;}
  req.log.error({error:err instanceof Error?err.message:"Unknown error"},"Request failed");
  res.status(500).json({error:"Une erreur inattendue est survenue. Réessayez."});
});

export default app;
