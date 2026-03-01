/**
 * GET /api/projects — returns all discovered projects from the database.
 */
import { Router, type IRouter } from "express";
import { getDb } from "../db/connection.js";
import type { ProjectRecord, ProjectListResponse } from "@claude-replay/shared";

export const projectsRouter: IRouter = Router();

interface ProjectRow {
  id: number;
  encoded_path: string;
  original_path: string;
  display_name: string;
  session_count: number;
  last_modified: string;
  created_at: string;
}

projectsRouter.get("/", (_req, res) => {
  const db = getDb();

  const rows = db
    .prepare<[], ProjectRow>(
      "SELECT id, encoded_path, original_path, display_name, session_count, last_modified, created_at FROM projects ORDER BY last_modified DESC"
    )
    .all();

  const projects: ProjectListResponse = rows.map((r) => ({
    id: r.id,
    encoded_path: r.encoded_path,
    original_path: r.original_path,
    display_name: r.display_name,
    session_count: r.session_count,
    last_modified: r.last_modified,
    created_at: r.created_at,
  } satisfies ProjectRecord));

  res.json(projects);
});
