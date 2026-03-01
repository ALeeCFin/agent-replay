/**
 * GET /api/projects — returns all discovered projects from the database.
 */
import { Router, type IRouter } from "express";
import { listProjects } from "../services/project-queries.js";

export const projectsRouter: IRouter = Router();

projectsRouter.get("/projects", (_req, res) => {
  const projects = listProjects();
  res.json(projects);
});
