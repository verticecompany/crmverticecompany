import express from "express";
import isAuth from "../middleware/isAuth";
import * as AiArchitectController from "../controllers/AiArchitectController";

const aiArchitectRoutes = express.Router();

aiArchitectRoutes.post("/ai-architect/analyze", isAuth, AiArchitectController.analyze);
aiArchitectRoutes.post("/ai-architect/build", isAuth, AiArchitectController.build);
aiArchitectRoutes.post("/ai-architect/refine", isAuth, AiArchitectController.refine);

export default aiArchitectRoutes;
