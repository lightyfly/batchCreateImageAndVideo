import { getUnfinishedJobs, updateJob, updateScene } from './db';
import { resumeJob } from './jobRunner';

export async function recoverUnfinishedJobs(): Promise<void> {
  const unfinished = getUnfinishedJobs();
  const tasks = unfinished.map(async job => {
    if (!job.remoteTaskId) {
      const errorMessage = 'Missing remoteTaskId';
      updateJob(job.id, { status: 'failed', errorMessage });
      updateScene(job.sceneId, { status: 'failed' });
      return;
    }
    await resumeJob(job);
  });
  await Promise.all(tasks);
}
