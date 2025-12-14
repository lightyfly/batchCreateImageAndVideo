import { Scene } from '../types/scene';
import { Asset } from '../types/asset';
import { Job } from '../types/job';

declare global {
  interface Window {
    api: {
      invoke: (channel: string, payload?: any) => Promise<any>;
      on: (channel: string, cb: (data: any) => void) => void;
    };
  }
}

export type SceneInput = {
  name?: string;
  prompt: string;
  negativePrompt?: string;
  stylePrompt?: string;
  roleRefImagePath?: string;
};

export const ipc = {
  importText2ImageScenes: (scenes: SceneInput[]): Promise<Scene[]> => window.api.invoke('scenes:importText2Image', scenes),
  importImage2VideoScenes: (scenes: SceneInput[]): Promise<Scene[]> => window.api.invoke('scenes:importImage2Video', scenes),
  listScenes: (type: string): Promise<Scene[]> => window.api.invoke('scenes:listByType', { type }),
  updateScene: (sceneId: string, patch: Partial<Scene>): Promise<Scene> => window.api.invoke('scenes:update', { sceneId, patch }),
  getAssetsByScene: (sceneId: string): Promise<Asset[]> => window.api.invoke('scenes:getAssets', { sceneId }),
  deleteScenes: (sceneIds: string[]): Promise<void> => window.api.invoke('scenes:delete', { sceneIds }),
  clearScenesByType: (type: string): Promise<void> => window.api.invoke('scenes:clearByType', { type }),
  startT2IBatch: (sceneIds: string[], globalStylePrompt: string): Promise<void> =>
    window.api.invoke('text2image:startBatch', { sceneIds, globalStylePrompt }),
  startI2VBatch: (sceneIds: string[]): Promise<void> => window.api.invoke('image2video:startBatch', { sceneIds }),
  importI2VFolder: (folderPath: string, sceneIds: string[]): Promise<void> =>
    window.api.invoke('image2video:importFolder', { folderPath, sceneIds }),
  importI2VFromHistory: (assetIds: string[], sceneIds: string[]): Promise<void> =>
    window.api.invoke('image2video:importFromText2Image', { assetIds, sceneIds }),
  getSettings: () => window.api.invoke('settings:get'),
  updateSettings: (patch: any) => window.api.invoke('settings:update', { patch }),
  testSettingsConnection: (): Promise<{ ok: boolean; message?: string }> =>
    window.api.invoke('settings:testConnection'),
  cancelJob: (jobId: string): Promise<void> => window.api.invoke('jobs:cancel', { jobId }),
  queueStatus: (): Promise<{ running: number; pending: number }> => window.api.invoke('jobs:queueStatus'),
  pauseQueue: (): Promise<void> => window.api.invoke('jobs:pauseQueue'),
  resumeQueue: (): Promise<void> => window.api.invoke('jobs:resumeQueue'),
  clearQueue: (): Promise<void> => window.api.invoke('jobs:clearQueue'),
  regenerateT2I: (sceneId: string, globalStylePrompt: string): Promise<void> =>
    window.api.invoke('text2image:regenerate', { sceneId, globalStylePrompt }),
  regenerateI2V: (sceneId: string): Promise<void> => window.api.invoke('image2video:regenerate', { sceneId }),
  openPath: (p: string): Promise<void> => window.api.invoke('shell:openPath', { path: p }),
  showItemInFolder: (p: string): Promise<void> => window.api.invoke('shell:showItemInFolder', { path: p }),
  createProject: (): Promise<{ projectDir: string; projectName?: string; canceled?: boolean }> => window.api.invoke('project:create')
};

export type ProgressEvent = { sceneId: string; progress: number; status: string };
export type JobProgressEvent = { jobId: string; progress: number; status: string };
