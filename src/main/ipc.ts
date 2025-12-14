import { ipcMain, shell, dialog } from 'electron';
import { v4 as uuidv4 } from 'uuid';
import {
  Scene,
  SceneType,
  getAssetsByIds,
  getAssetsByScene,
  getSceneById,
  getScenesByType,
  insertScenes,
  updateScene,
  deleteScenes,
  clearScenesByType
} from './db';
import { listImagesInFolder } from './fileOps';
import { startImage2VideoBatch, startText2ImageBatch, cancelJob, getQueueStatus, pauseQueue, resumeQueue, clearPendingQueue } from './jobRunner';
import { getSettings, updateSettings } from './settingsStore';
import axios from 'axios';
import path from 'path';
import { ensureDir } from './fileOps';

export type SceneInput = {
  name?: string;
  prompt: string;
  negativePrompt?: string;
  stylePrompt?: string;
  roleRefImagePath?: string;
  inputImagePath?: string;
};

function buildSceneRecords(inputs: SceneInput[], type: SceneType): Scene[] {
  const now = Date.now();
  return inputs.map((input, idx) => ({
    id: uuidv4(),
    type,
    name: input.name || `Scene ${idx + 1}`,
    prompt: input.prompt,
    negativePrompt: input.negativePrompt,
    stylePrompt: input.stylePrompt,
    roleRefImagePath: input.roleRefImagePath,
    inputImagePath: input.inputImagePath,
    status: 'idle',
    progress: 0,
    createdAt: now + idx,
    updatedAt: now + idx
  }));
}

export function registerIpcHandlers() {
  ipcMain.handle('scenes:importText2Image', async (_event, inputs: SceneInput[]) => {
    const records = buildSceneRecords(inputs, 'text2image');
    insertScenes(records);
    return records;
  });

  ipcMain.handle('scenes:importImage2Video', async (_event, inputs: SceneInput[]) => {
    const records = buildSceneRecords(inputs, 'image2video');
    insertScenes(records);
    return records;
  });

  ipcMain.handle('scenes:listByType', async (_event, payload: { type: SceneType }) => {
    return getScenesByType(payload.type);
  });

  ipcMain.handle('scenes:update', async (_event, payload: { sceneId: string; patch: Partial<Scene> }) => {
    updateScene(payload.sceneId, payload.patch);
    return getSceneById(payload.sceneId);
  });

  ipcMain.handle('scenes:getAssets', async (_event, payload: { sceneId: string }) => {
    return getAssetsByScene(payload.sceneId);
  });

  ipcMain.handle('scenes:delete', async (_event, payload: { sceneIds: string[] }) => {
    deleteScenes(payload.sceneIds);
    return true;
  });

  ipcMain.handle('scenes:clearByType', async (_event, payload: { type: SceneType }) => {
    clearScenesByType(payload.type);
    return true;
  });

  ipcMain.handle('text2image:startBatch', async (_event, payload: { sceneIds: string[]; globalStylePrompt: string }) => {
    console.log('[ipc] text2image:startBatch', payload.sceneIds.length);
    startText2ImageBatch(payload.sceneIds, payload.globalStylePrompt);
    return true;
  });

  ipcMain.handle('text2image:regenerate', async (_event, payload: { sceneId: string; globalStylePrompt: string }) => {
    startText2ImageBatch([payload.sceneId], payload.globalStylePrompt);
    return true;
  });

  ipcMain.handle('image2video:startBatch', async (_event, payload: { sceneIds: string[] }) => {
    console.log('[ipc] image2video:startBatch', payload.sceneIds.length);
    startImage2VideoBatch(payload.sceneIds);
    return true;
  });

  ipcMain.handle('image2video:regenerate', async (_event, payload: { sceneId: string }) => {
    startImage2VideoBatch([payload.sceneId]);
    return true;
  });

  ipcMain.handle('image2video:importFolder', async (_event, payload: { folderPath: string; sceneIds: string[] }) => {
    const images = listImagesInFolder(payload.folderPath);
    const used = new Set<string>();
    payload.sceneIds.forEach(sceneId => {
      const scene = getSceneById(sceneId);
      if (!scene) return;
      const nameKey = (scene.name || '').toLowerCase().replace(/\s+/g, '');
      let matched = images.find(img => img.toLowerCase().includes(nameKey) && !used.has(img));
      if (!matched && images.length > 0) {
        matched = images.find(img => !used.has(img));
      }
      if (matched) {
        used.add(matched);
        updateScene(sceneId, { inputImagePath: matched });
      }
    });
    return true;
  });

  ipcMain.handle('image2video:importFromText2Image', async (_event, payload: { assetIds: string[]; sceneIds: string[] }) => {
    const assets = getAssetsByIds(payload.assetIds);
    payload.sceneIds.forEach((sceneId, idx) => {
      const asset = assets[idx];
      if (asset?.localPath) {
        updateScene(sceneId, { inputImagePath: asset.localPath });
      }
    });
    return true;
  });

  ipcMain.handle('settings:get', async () => getSettings());

  ipcMain.handle('settings:update', async (_event, payload: { patch: any }) => updateSettings(payload.patch));

  ipcMain.handle('project:create', async () => {
    const settings = getSettings();
    const result = await dialog.showOpenDialog({
      title: '选择项目目录',
      properties: ['openDirectory', 'createDirectory', 'promptToCreate']
    });
    if (result.canceled || !result.filePaths?.[0]) {
      return { canceled: true };
    }
    const projectDir = result.filePaths[0];
    ensureDir(projectDir);
    const name = path.basename(projectDir);
    const updated = updateSettings({ currentProjectDir: projectDir, currentProjectName: name });
    return { projectDir, projectName: name, settings: updated };
  });

  ipcMain.handle('settings:testConnection', async () => {
    const settings = getSettings();
    const debugBase = { baseUrl: settings.baseUrl, hasApiKey: !!settings.apiKey, provider: settings.provider };
    if (!settings.baseUrl) {
      return { ok: false, message: '未配置基础 URL', debug: debugBase };
    }
    const buildUrl = (base: string, pathname: string) => base.replace(/\/+$/, '') + '/' + pathname.replace(/^\/+/, '');
    const provider = settings.provider || (settings.baseUrl.includes('aicso') ? 'aicso' : settings.baseUrl.includes('googleapis') ? 'google' : 'apicore');
    const testUrl = provider === 'google' ? buildUrl(settings.baseUrl, '/models') : buildUrl(settings.baseUrl, '/models');
    try {
      console.log('[settings:testConnection] url=', testUrl, 'provider=', provider, 'hasApiKey=', !!settings.apiKey);
      const headers =
        provider === 'google'
          ? { 'x-goog-api-key': settings.apiKey }
          : settings.apiKey
          ? { Authorization: `Bearer ${settings.apiKey}` }
          : undefined;
      const resp = await axios.get(testUrl, {
        headers,
        params: provider === 'google' ? { key: settings.apiKey } : undefined,
        timeout: 8000,
        validateStatus: () => true
      });
      console.log('[settings:testConnection] status=', resp.status);
      return { ok: resp.status < 400, message: `HTTP ${resp.status}`, debug: { ...debugBase, status: resp.status, url: testUrl } };
    } catch (error) {
      const message = error instanceof Error ? error.message : '请求失败';
      console.error('[settings:testConnection] error=', message);
      return { ok: false, message, debug: { ...debugBase, error: message, url: testUrl } };
    }
  });

  ipcMain.handle('jobs:cancel', async (_event, payload: { jobId: string }) => {
    cancelJob(payload.jobId);
    return true;
  });

  ipcMain.handle('jobs:pauseQueue', async () => {
    pauseQueue();
    return true;
  });

  ipcMain.handle('jobs:resumeQueue', async () => {
    resumeQueue();
    return true;
  });

  ipcMain.handle('jobs:clearQueue', async () => {
    clearPendingQueue();
    return true;
  });

  ipcMain.handle('jobs:queueStatus', async () => getQueueStatus());

  ipcMain.handle('shell:openPath', async (_event, payload: { path: string }) => {
    await shell.openPath(payload.path);
    return true;
  });

  ipcMain.handle('shell:showItemInFolder', async (_event, payload: { path: string }) => {
    shell.showItemInFolder(payload.path);
    return true;
  });
}
