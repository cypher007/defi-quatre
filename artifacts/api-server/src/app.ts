import express, { type Express } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";
import { GameError } from "./lib/game-types";

const app: Express = express();
// Behind the hosting proxy: req.ip and the secure cookie depend on the original request.
app.set("trust proxy", 1);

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
app.use(cookieParser());
app.use(express.json({ limit: "20kb" }));
app.use(express.urlencoded({ extended: true }));

app.use("/api", router);
app.use((err:unknown, req:express.Request, res:express.Response, _next:express.NextFunction) => {
  if(err instanceof GameError) {res.status(err.status).json({error:err.message,errorEn:err.en});return;}
  req.log.error({error:err instanceof Error?err.message:"Unknown error"},"Request failed");
  res.status(500).json({error:"Une erreur inattendue est survenue. Réessayez.",errorEn:"Something went wrong. Please try again."});
});

export default app;
