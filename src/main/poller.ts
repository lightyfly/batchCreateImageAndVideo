import { OpenAICompatibleClient, PollResult } from './openaiClient';

function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export async function pollUntilDone(
  client: OpenAICompatibleClient,
  remoteTaskId: string,
  onProgress: (p: number) => void,
  pollIntervalMs: number
): Promise<PollResult> {
  while (true) {
    const result = await client.pollTask(remoteTaskId);
    // Debug log for troubleshooting
    console.log('[poller] pollTask', { remoteTaskId, status: result.status, progress: result.progress });
    if (typeof result.progress === 'number') {
      onProgress(result.progress);
    }

    if (result.status === 'succeeded') {
      return result;
    }
    if (result.status === 'failed') {
      throw new Error(result.errorMessage || 'Task failed');
    }

    await sleep(pollIntervalMs);
  }
}
