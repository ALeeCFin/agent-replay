/**
 * GET /api/compare?sessionA=:id&sessionB=:id — side-by-side metadata comparison.
 */
import { Router, type IRouter } from "express";
import { getSessionForCompare, computeSessionStats } from "../services/compare-queries.js";
import type { CompareResponse, SessionComparisonSide } from "@claude-replay/shared";

export const compareRouter: IRouter = Router();

compareRouter.get("/compare", (req, res) => {
  const sessionAId = Number(req.query["sessionA"]);
  const sessionBId = Number(req.query["sessionB"]);

  if (isNaN(sessionAId) || isNaN(sessionBId)) {
    res.status(400).json({ error: "Bad Request", message: "sessionA and sessionB query params are required", statusCode: 400 });
    return;
  }

  const sessionA = getSessionForCompare(sessionAId);
  const sessionB = getSessionForCompare(sessionBId);

  if (sessionA === undefined || sessionB === undefined) {
    res.status(404).json({ error: "Not Found", message: "One or both sessions not found", statusCode: 404 });
    return;
  }

  const response: CompareResponse = {
    sessionA: { session: sessionA, stats: computeSessionStats(sessionAId) } satisfies SessionComparisonSide,
    sessionB: { session: sessionB, stats: computeSessionStats(sessionBId) } satisfies SessionComparisonSide,
  };

  res.json(response);
});
