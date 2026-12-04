import { Router } from "express";
import isAuth from "../middleware/isAuth";
import isVerticeStationAllowed from "../middleware/isVerticeStationAllowed";
import * as VerticeStationController from "../controllers/VerticeStationController";
import * as VerticeStationAgentTestController from "../controllers/VerticeStationAgentTestController";

const verticeStationRoutes = Router();

verticeStationRoutes.use("/api/vertice-station", isAuth, isVerticeStationAllowed);

verticeStationRoutes.get("/api/vertice-station/collections", VerticeStationController.listCollections);

verticeStationRoutes.get(
  "/api/vertice-station/collections/:collection",
  VerticeStationController.listDocs
);
verticeStationRoutes.get(
  "/api/vertice-station/collections/:collection/:docId",
  VerticeStationController.getDoc
);
verticeStationRoutes.put(
  "/api/vertice-station/collections/:collection/:docId",
  VerticeStationController.upsertDoc
);
verticeStationRoutes.post(
  "/api/vertice-station/collections/:collection",
  VerticeStationController.upsertDoc
);
verticeStationRoutes.delete(
  "/api/vertice-station/collections/:collection/:docId",
  VerticeStationController.deleteDoc
);

verticeStationRoutes.get("/api/vertice-station/assets", VerticeStationController.listAssets);
verticeStationRoutes.post("/api/vertice-station/assets", VerticeStationController.uploadAsset);
verticeStationRoutes.get("/api/vertice-station/assets/:id", VerticeStationController.getAsset);
verticeStationRoutes.delete("/api/vertice-station/assets/:id", VerticeStationController.deleteAsset);

verticeStationRoutes.post(
  "/api/vertice-station/agent-test",
  VerticeStationAgentTestController.testAgent
);

export default verticeStationRoutes;
