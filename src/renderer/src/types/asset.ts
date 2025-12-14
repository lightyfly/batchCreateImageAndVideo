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
