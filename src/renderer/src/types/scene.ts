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
