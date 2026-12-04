import express from "express";
import isAuth from "../../../middleware/isAuth";
import * as C from "../controllers/GroqIntegrationController";

const r = express.Router();

r.get("/groq/integration", isAuth, C.showIntegration);
r.put("/groq/integration", isAuth, C.updateIntegration);
r.post("/groq/test", isAuth, C.postTest);

export default r;
