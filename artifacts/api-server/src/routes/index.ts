import { Router, type IRouter } from "express";
import healthRouter from "./health";
import accountRouter from "./account";
import gameRouter from "./game";

const router: IRouter = Router();

router.use(healthRouter);
router.use(accountRouter);
router.use(gameRouter);

export default router;
