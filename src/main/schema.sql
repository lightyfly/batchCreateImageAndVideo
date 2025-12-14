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
