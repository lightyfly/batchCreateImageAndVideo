import { create } from 'zustand';
import { Scene, SceneType } from '../types/scene';
import { ipc, SceneInput, ProgressEvent } from '../lib/ipcClient';

interface ScenesState {
  text2imageScenes: Scene[];
  image2videoScenes: Scene[];
  globalStylePrompt: string;
  loadScenes: (type: SceneType) => Promise<void>;
  importScenes: (type: SceneType, inputs: SceneInput[]) => Promise<void>;
  updateScene: (sceneId: string, patch: Partial<Scene>) => Promise<void>;
  bindImagesToScenes: (paths: string[]) => Promise<void>;
  setGlobalStylePrompt: (v: string) => void;
  deleteScenes: (sceneIds: string[], type: SceneType) => Promise<void>;
  clearByType: (type: SceneType) => Promise<void>;
  createScene: (type: SceneType) => Promise<void>;
}

let subscribed = false;

function subscribeToProgress(set: any) {
  if (subscribed || typeof window === 'undefined' || !window.api) return;
  window.api.on('scenes:progress', (payload: ProgressEvent) => {
    set((state: ScenesState) => {
      const listKey = state.text2imageScenes.find(s => s.id === payload.sceneId)
        ? 'text2imageScenes'
        : 'image2videoScenes';
      const list = [...(state as any)[listKey]] as Scene[];
      const idx = list.findIndex(s => s.id === payload.sceneId);
      if (idx >= 0) {
        list[idx] = { ...list[idx], progress: payload.progress, status: payload.status };
      }
      return { ...(state as any), [listKey]: list } as ScenesState;
    });
  });
  subscribed = true;
}

export const useScenesStore = create<ScenesState>((set, get) => {
  subscribeToProgress(set);
  return {
    text2imageScenes: [],
    image2videoScenes: [],
    globalStylePrompt:
      '3D animation film style, stylized realism, clean PBR shading, soft global illumination, ACES-like tonemapping, crisp anti-aliasing.\n图片比例【竖屏9:16】',
    loadScenes: async type => {
      const scenes = await ipc.listScenes(type);
      if (type === 'text2image') {
        set({ text2imageScenes: scenes });
      } else {
        set({ image2videoScenes: scenes });
      }
    },
    importScenes: async (type, inputs) => {
      if (type === 'text2image') {
        await ipc.importText2ImageScenes(inputs);
      } else {
        await ipc.importImage2VideoScenes(inputs);
      }
      await get().loadScenes(type);
    },
    updateScene: async (sceneId, patch) => {
      await ipc.updateScene(sceneId, patch);
      const state = get();
      const key = state.text2imageScenes.find(s => s.id === sceneId) ? 'text2imageScenes' : 'image2videoScenes';
      const list = [...(state as any)[key]] as Scene[];
      const idx = list.findIndex(s => s.id === sceneId);
      if (idx >= 0) {
        list[idx] = { ...list[idx], ...patch } as Scene;
        set({ ...(state as any), [key]: list });
      }
    },
    bindImagesToScenes: async paths => {
      const state = get();
      const list = [...state.image2videoScenes];
      paths.forEach((p, idx) => {
        if (list[idx]) {
          list[idx] = { ...list[idx], inputImagePath: p };
          ipc.updateScene(list[idx].id, { inputImagePath: p });
        }
      });
      set({ image2videoScenes: list });
    },
    setGlobalStylePrompt: v => set({ globalStylePrompt: v }),
    deleteScenes: async (sceneIds, type) => {
      await ipc.deleteScenes(sceneIds);
      await get().loadScenes(type);
    },
    clearByType: async type => {
      await ipc.clearScenesByType(type);
      await get().loadScenes(type);
    },
    createScene: async type => {
      const name = `场景 ${Date.now()}`;
      const newScene: SceneInput = { name, prompt: '' };
      if (type === 'text2image') {
        await ipc.importText2ImageScenes([newScene]);
      } else {
        await ipc.importImage2VideoScenes([newScene]);
      }
      await get().loadScenes(type);
    }
  };
});
