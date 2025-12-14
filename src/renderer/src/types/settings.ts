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
