import path from 'path';
import fs from 'fs';
import Database from 'better-sqlite3';
import { fileURLToPath } from 'url';
import { ensureDir, getDefaultRootDir } from './fileOps';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
let db: Database.Database | null = null;
const defaultSchema = `
CREATE TABLE IF NOT EXISTS scenes (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  name TEXT NOT NULL,
  prompt TEXT NOT NULL,
  negativePrompt TEXT,
  stylePrompt TEXT,
  roleRefImagePath TEXT,
  inputImagePath TEXT,
  status TEXT NOT NULL,
  progress INTEGER NOT NULL DEFAULT 0,
  createdAt INTEGER NOT NULL,
  updatedAt INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS jobs (
  id TEXT PRIMARY KEY,
  sceneId TEXT NOT NULL,
  type TEXT NOT NULL,
  requestPayload TEXT NOT NULL,
  status TEXT NOT NULL,
  progress INTEGER NOT NULL DEFAULT 0,
  remoteTaskId TEXT,
  errorMessage TEXT,
  createdAt INTEGER NOT NULL,
  updatedAt INTEGER NOT NULL,
  FOREIGN KEY(sceneId) REFERENCES scenes(id)
);

CREATE TABLE IF NOT EXISTS assets (
  id TEXT PRIMARY KEY,
  sceneId TEXT NOT NULL,
  jobId TEXT NOT NULL,
  type TEXT NOT NULL,
  localPath TEXT NOT NULL,
  previewPath TEXT,
  meta TEXT,
  createdAt INTEGER NOT NULL,
  FOREIGN KEY(sceneId) REFERENCES scenes(id),
  FOREIGN KEY(jobId) REFERENCES jobs(id)
);
`;

export type SceneType = 'text2image' | 'image2video';

export interface Scene {
  id: string;
  type: SceneType;
  name: string;
  prompt: string;
  negativePrompt?: string;
  stylePrompt?: string;
  roleRefImagePath?: string;
  inputImagePath?: string;
  status: string;
  progress: number;
  createdAt: number;
  updatedAt: number;
}

export interface Job {
  id: string;
  sceneId: string;
  type: string;
  requestPayload: any;
  status: string;
  progress: number;
  remoteTaskId?: string;
  errorMessage?: string;
  createdAt: number;
  updatedAt: number;
}

export interface Asset {
  id: string;
  sceneId: string;
  jobId: string;
  type: string;
  localPath: string;
  previewPath?: string;
  meta?: any;
  createdAt: number;
}

function getDB(): Database.Database {
  if (!db) {
    throw new Error('DB not initialized');
  }
  return db;
}

export async function initDB(): Promise<void> {
  const dbPath = path.join(getDefaultRootDir(), 'data.db');
  ensureDir(path.dirname(dbPath));
  db = new Database(dbPath);
  const schemaPath = path.join(__dirname, 'schema.sql');
  const schema = fs.existsSync(schemaPath) ? fs.readFileSync(schemaPath, 'utf-8') : defaultSchema;
  db.exec(schema);
}

export function insertScenes(scenes: Scene[]): void {
  const statement = getDB().prepare(`
    INSERT OR REPLACE INTO scenes (
      id, type, name, prompt, negativePrompt, stylePrompt, roleRefImagePath, inputImagePath, status, progress, createdAt, updatedAt
    ) VALUES (@id, @type, @name, @prompt, @negativePrompt, @stylePrompt, @roleRefImagePath, @inputImagePath, @status, @progress, @createdAt, @updatedAt)
  `);
  const transaction = getDB().transaction((items: Scene[]) => {
    items.forEach(item => statement.run(item));
  });
  transaction(scenes);
}

export function updateScene(sceneId: string, patch: Partial<Scene>): void {
  const fields = Object.keys(patch);
  if (fields.length === 0) return;
  const now = Date.now();
  const setters = fields.map(key => `${key}=@${key}`).join(', ');
  const stmt = getDB().prepare(`UPDATE scenes SET ${setters}, updatedAt=@updatedAt WHERE id=@id`);
  stmt.run({ ...patch, id: sceneId, updatedAt: now });
}

export function getScenesByType(type: SceneType): Scene[] {
  const stmt = getDB().prepare('SELECT * FROM scenes WHERE type=? ORDER BY createdAt DESC');
  return stmt.all(type) as Scene[];
}

export function getSceneById(id: string): Scene | undefined {
  const stmt = getDB().prepare('SELECT * FROM scenes WHERE id=? LIMIT 1');
  return stmt.get(id) as Scene | undefined;
}

export function insertJob(job: Job): void {
  const stmt = getDB().prepare(`
    INSERT OR REPLACE INTO jobs (id, sceneId, type, requestPayload, status, progress, remoteTaskId, errorMessage, createdAt, updatedAt)
    VALUES (@id, @sceneId, @type, @requestPayload, @status, @progress, @remoteTaskId, @errorMessage, @createdAt, @updatedAt)
  `);
  const toSave = {
    ...job,
    requestPayload: JSON.stringify(job.requestPayload ?? {}),
    remoteTaskId: job.remoteTaskId ?? null,
    errorMessage: job.errorMessage ?? null
  };
  stmt.run(toSave);
}

export function updateJob(jobId: string, patch: Partial<Job>): void {
  const fields = Object.keys(patch);
  if (fields.length === 0) return;
  const setters = fields.map(key => `${key}=@${key}`).join(', ');
  const stmt = getDB().prepare(`UPDATE jobs SET ${setters}, updatedAt=@updatedAt WHERE id=@id`);
  const payload = {
    ...patch,
    requestPayload: patch.requestPayload !== undefined ? JSON.stringify(patch.requestPayload) : undefined,
    id: jobId,
    updatedAt: Date.now()
  } as any;
  stmt.run(payload);
}

export function getUnfinishedJobs(): Job[] {
  const stmt = getDB().prepare(`SELECT * FROM jobs WHERE status IN ('queued','running')`);
  return stmt.all().map((row: any) => ({
    ...row,
    requestPayload: row.requestPayload ? JSON.parse(row.requestPayload) : {}
  }));
}

export function insertAssets(assets: Asset[]): void {
  const stmt = getDB().prepare(`
    INSERT OR REPLACE INTO assets (id, sceneId, jobId, type, localPath, previewPath, meta, createdAt)
    VALUES (@id, @sceneId, @jobId, @type, @localPath, @previewPath, @meta, @createdAt)
  `);
  const transaction = getDB().transaction((items: Asset[]) => {
    items.forEach(item =>
      stmt.run({
        ...item,
        previewPath: item.previewPath ?? null,
        meta: item.meta ? JSON.stringify(item.meta) : null
      })
    );
  });
  transaction(assets);
}

export function getAssetsByScene(sceneId: string): Asset[] {
  const stmt = getDB().prepare('SELECT * FROM assets WHERE sceneId=? ORDER BY createdAt DESC');
  return stmt.all(sceneId).map((row: any) => ({
    ...row,
    meta: row.meta ? JSON.parse(row.meta) : undefined
  }));
}

export function getAssetsByIds(ids: string[]): Asset[] {
  if (ids.length === 0) return [];
  const placeholders = ids.map(() => '?').join(',');
  const stmt = getDB().prepare(`SELECT * FROM assets WHERE id IN (${placeholders})`);
  return stmt.all(...ids).map((row: any) => ({
    ...row,
    meta: row.meta ? JSON.parse(row.meta) : undefined
  }));
}

export function deleteScenes(sceneIds: string[]): void {
  if (!sceneIds.length) return;
  const placeholders = sceneIds.map(() => '?').join(',');
  const dbHandle = getDB();
  const deleteAssets = dbHandle.prepare(`DELETE FROM assets WHERE sceneId IN (${placeholders})`);
  const deleteJobs = dbHandle.prepare(`DELETE FROM jobs WHERE sceneId IN (${placeholders})`);
  const deleteScenesStmt = dbHandle.prepare(`DELETE FROM scenes WHERE id IN (${placeholders})`);
  const tx = dbHandle.transaction((ids: string[]) => {
    deleteAssets.run(...ids);
    deleteJobs.run(...ids);
    deleteScenesStmt.run(...ids);
  });
  tx(sceneIds);
}

export function clearScenesByType(type: SceneType): void {
  const dbHandle = getDB();
  const ids = dbHandle.prepare('SELECT id FROM scenes WHERE type=?').all(type).map((r: any) => r.id as string);
  if (!ids.length) return;
  deleteScenes(ids);
}
