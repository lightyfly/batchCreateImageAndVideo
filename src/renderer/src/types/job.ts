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
