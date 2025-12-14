import fs from 'fs';
import path from 'path';
import { ensureDir, getDefaultRootDir } from './fileOps';

export interface AppSettings {
  provider?: 'apicore' | 'aicso' | 'google';
  baseUrl: string;
  apiKey: string;
  text2imageModel: string;
  image2videoModel: string;
  text2imageCount: number;
  text2imageSize: string;
  text2imageSystemPrompt: string;
  globalRoles: { name: string; imagePath: string }[];
  extraParamsText2Image: any;
  extraParamsImage2Video: any;
  concurrency: number;
  pollIntervalMs: number;
  outputDir: string;
  currentProjectDir?: string;
  currentProjectName?: string;
}

const SETTINGS_PATH = path.join(getDefaultRootDir(), 'settings.json');
let settingsCache: AppSettings | null = null;

function defaultSettings(): AppSettings {
  return {
    provider: 'apicore',
    baseUrl: 'https://api.apicore.ai/v1/',
    apiKey: '',
    text2imageModel: 'nano-banana-vip',
    image2videoModel: 'veo3.1-components',
    text2imageCount: 1,
    text2imageSize: '1:1',
    text2imageSystemPrompt:
      '你是一个AI图像生成助手，根据用户的文字描述和参考图片生成一张高质量的图片。必须严格按照用户选择的宽高比生成图片，不得偏离。',
    globalRoles: [],
    extraParamsText2Image: {},
    extraParamsImage2Video: {},
    concurrency: 2,
    pollIntervalMs: 2000,
    outputDir: path.join(getDefaultRootDir(), 'outputs'),
    currentProjectDir: path.join(getDefaultRootDir(), 'outputs'),
    currentProjectName: '默认项目'
  };
}

export async function initSettingsStore(): Promise<void> {
  ensureDir(path.dirname(SETTINGS_PATH));
  if (!fs.existsSync(SETTINGS_PATH)) {
    settingsCache = defaultSettings();
    fs.writeFileSync(SETTINGS_PATH, JSON.stringify(settingsCache, null, 2));
  } else {
    const file = fs.readFileSync(SETTINGS_PATH, 'utf-8');
    settingsCache = JSON.parse(file) as AppSettings;
  }
  ensureDir(settingsCache.outputDir);
}

export function getSettings(): AppSettings {
  if (!settingsCache) {
    settingsCache = defaultSettings();
  }
  // ensure new fields exist
  settingsCache = { ...defaultSettings(), ...settingsCache };
  return settingsCache;
}

export function updateSettings(patch: Partial<AppSettings>): AppSettings {
  if (!settingsCache) {
    settingsCache = defaultSettings();
  }
  settingsCache = { ...settingsCache, ...patch };
  ensureDir(settingsCache.outputDir);
  fs.writeFileSync(SETTINGS_PATH, JSON.stringify(settingsCache, null, 2));
  return settingsCache;
}
