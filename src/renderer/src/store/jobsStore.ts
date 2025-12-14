import { create } from 'zustand';
import { ipc, JobProgressEvent } from '../lib/ipcClient';

interface JobsState {
  jobs: Record<string, { progress: number; status: string }>;
  queueStatus: { running: number; pending: number };
  cancelJob: (jobId: string) => Promise<void>;
  refreshQueueStatus: () => Promise<void>;
}

let subscribed = false;

function subscribe(set: any) {
  if (subscribed || typeof window === 'undefined' || !window.api) return;
  window.api.on('jobs:progress', (payload: JobProgressEvent) => {
    set((state: JobsState) => ({
      ...state,
      jobs: {
        ...state.jobs,
        [payload.jobId]: { progress: payload.progress, status: payload.status }
      }
    }));
  });
  subscribed = true;
}

export const useJobsStore = create<JobsState>((set, get) => {
  subscribe(set);
  return {
    jobs: {},
    queueStatus: { running: 0, pending: 0 },
    cancelJob: async jobId => {
      await ipc.cancelJob(jobId);
    },
    refreshQueueStatus: async () => {
      const status = await ipc.queueStatus();
      set({ queueStatus: status });
    }
  };
});
