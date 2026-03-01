/**
 * GET /api/sessions/:id/errors — detected errors for a session.
 */
import { Router, type IRouter } from "express";
import { getDetectedErrors } from "../services/error-queries.js";

export const errorsRouter: IRouter = Router();

errorsRouter.get("/sessions/:id/errors", (req, res) => {
  const sessionId = Number(req.params["id"]);

  if (isNaN(sessionId)) {
    res.status(400).json({ error: "Bad Request", message: "Invalid session id", statusCode: 400 });
    return;
  }

  const response = getDetectedErrors(sessionId);
  res.json(response);
});
