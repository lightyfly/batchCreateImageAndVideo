import { create } from 'zustand';
import { ipc } from '../lib/ipcClient';
import { AppSettings } from '../types/settings';

interface SettingsState {
  settings: AppSettings | null;
  loadSettings: () => Promise<void>;
  updateSettings: (patch: Partial<AppSettings>) => Promise<void>;
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  settings: null,
  loadSettings: async () => {
    const settings = await ipc.getSettings();
    set({ settings });
  },
  updateSettings: async patch => {
    const updated = await ipc.updateSettings(patch);
    set({ settings: updated });
  }
}));
