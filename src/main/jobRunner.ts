import { BrowserWindow } from 'electron';
import path from 'path';
import PQueue from 'p-queue';
import { v4 as uuidv4 } from 'uuid';
import {
  Asset,
  Job,
  Scene,
  SceneType,
  getSceneById,
  insertAssets,
  insertJob,
  updateJob,
  updateScene
} from './db';
import { OpenAICompatibleClient, PollResult } from './openaiClient';
import { pollUntilDone } from './poller';
import { downloadToFile, makeImage2VideoOutDir, makeText2ImageOutDir } from './fileOps';
import { getSettings } from './settingsStore';
import fs from 'fs';

const queue = new PQueue({ concurrency: getSettings().concurrency || 2 });
const canceledJobs = new Set<string>();

function emitSceneProgress(payload: { sceneId: string; progress: number; status: string }) {
  const win = BrowserWindow.getAllWindows()[0];
  win?.webContents.send('scenes:progress', payload);
}

function emitJobProgress(payload: { jobId: string; progress: number; status: string }) {
  const win = BrowserWindow.getAllWindows()[0];
  win?.webContents.send('jobs:progress', payload);
}

function refreshConcurrency() {
  queue.concurrency = getSettings().concurrency || 2;
}

async function handleSuccess(scene: Scene, jobId: string, type: SceneType, pollResult: PollResult) {
  const assets: Asset[] = [];
  const now = Date.now();
  const settings = getSettings();
  const projectRoot = settings.currentProjectDir || settings.outputDir;
  const baseName = scene.name || scene.id;

  if (type === 'text2image') {
    const outDir = makeText2ImageOutDir(scene.id, projectRoot);
    const safeName = baseName.replace(/[^a-zA-Z0-9-_]/g, '_') || 'scene';
    const existing = fs.existsSync(outDir)
      ? fs.readdirSync(outDir).filter(name => name.startsWith(`${safeName}-`) && /\d+/.test(name))
      : [];
    let maxIndex = 0;
    existing.forEach(name => {
      const m = name.match(/-(\d+)\./);
      if (m) {
        const num = Number(m[1]);
        if (!Number.isNaN(num)) {
          maxIndex = Math.max(maxIndex, num);
        }
      }
    });
    let index = maxIndex + 1;

    if (pollResult.resultUrls && pollResult.resultUrls.length) {
      for (const url of pollResult.resultUrls) {
        const ext = path.extname(url.split('?')[0]) || '.png';
        const filename = `${safeName}-${index}${ext}`;
        const localPath = path.join(outDir, filename);
        await downloadToFile(url, localPath);
        assets.push({
          id: uuidv4(),
          sceneId: scene.id,
          jobId,
          type: 'image',
          localPath,
          createdAt: now + index,
          meta: { sourceUrl: url }
        });
        index++;
      }
    } else if (pollResult.base64Images && pollResult.base64Images.length) {
      for (const dataUrl of pollResult.base64Images) {
        const filename = `${safeName}-${index}.png`;
        const localPath = path.join(outDir, filename);
        const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
        fs.writeFileSync(localPath, Buffer.from(base64, 'base64'));
        assets.push({
          id: uuidv4(),
          sceneId: scene.id,
          jobId,
          type: 'image',
          localPath,
          createdAt: now + index,
          meta: { sourceUrl: 'base64' }
        });
        index++;
      }
    } else {
      throw new Error('No image URLs or base64 images in response');
    }
  }

  if (type === 'image2video' && pollResult.videoUrl) {
    const outDir = makeImage2VideoOutDir(scene.id, projectRoot);
    const filename = `video-${now}.mp4`;
    const localPath = path.join(outDir, filename);
    await downloadToFile(pollResult.videoUrl, localPath);
    assets.push({
      id: uuidv4(),
      sceneId: scene.id,
      jobId,
      type: 'video',
      localPath,
      createdAt: now,
      meta: { sourceUrl: pollResult.videoUrl }
    });
  }

  if (assets.length) {
    insertAssets(assets);
  }

  updateScene(scene.id, { status: 'succeeded', progress: 100 });
  updateJob(jobId, { status: 'succeeded', progress: 100 });
  emitSceneProgress({ sceneId: scene.id, progress: 100, status: 'succeeded' });
  emitJobProgress({ jobId, progress: 100, status: 'succeeded' });
}

async function runScene(sceneId: string, type: SceneType, globalStylePrompt?: string) {
  const scene = getSceneById(sceneId);
  if (!scene) {
    console.warn('[jobRunner] scene not found', sceneId);
    return;
  }
  console.log('[jobRunner] start scene', { sceneId, type, promptLen: scene.prompt?.length || 0 });

  const settings = getSettings();
  const client = new OpenAICompatibleClient(settings);
  const now = Date.now();
  const jobId = sceneId;

  insertJob({
    id: jobId,
    sceneId,
    type,
    requestPayload: {},
    status: 'queued',
    progress: 0,
    remoteTaskId: null,
    errorMessage: null,
    createdAt: now,
    updatedAt: now
  });
  updateScene(sceneId, { status: 'queued', progress: 0 });
  emitSceneProgress({ sceneId, progress: 0, status: 'queued' });
  emitJobProgress({ jobId, progress: 0, status: 'queued' });

  if (canceledJobs.has(jobId)) {
    updateJob(jobId, { status: 'canceled' });
    updateScene(sceneId, { status: 'canceled' });
    return;
  }

  try {
    updateJob(jobId, { status: 'running' });
    updateScene(sceneId, { status: 'running' });
    emitSceneProgress({ sceneId, progress: 0, status: 'running' });
    emitJobProgress({ jobId, progress: 0, status: 'running' });

    const submitResult =
      type === 'text2image'
        ? await client.submitText2Image(scene, globalStylePrompt || '')
        : await client.submitImage2Video(scene);

    if (!submitResult.remoteTaskId) {
      throw new Error('remoteTaskId missing from submit response');
    }

    updateJob(jobId, { remoteTaskId: submitResult.remoteTaskId, requestPayload: submitResult.payload });

    // Sync response (chat/completions) short-circuit
    if (submitResult.remoteTaskId === 'sync') {
      const urls = (submitResult as any).resultUrls || submitResult.payload?.resultUrls || [];
      const b64 = (submitResult as any).base64Images || submitResult.payload?.base64Images || [];
      await handleSuccess(scene, jobId, type, { status: 'succeeded', resultUrls: urls, base64Images: b64 });
    } else {
      const pollResult = await pollUntilDone(client, submitResult.remoteTaskId, progress => {
        updateJob(jobId, { progress });
        updateScene(sceneId, { progress });
        emitSceneProgress({ sceneId, progress, status: 'running' });
        emitJobProgress({ jobId, progress, status: 'running' });
      }, settings.pollIntervalMs);

      await handleSuccess(scene, jobId, type, pollResult);
    }
  } catch (error) {
    const axiosResp = (error as any)?.response;
    const respStatus = axiosResp?.status;
    const respData = axiosResp?.data;
    const message = error instanceof Error ? error.message : 'Job failed';
    updateJob(jobId, { status: 'failed', errorMessage: message });
    updateScene(sceneId, { status: 'failed' });
    emitSceneProgress({ sceneId, progress: 0, status: 'failed' });
    emitJobProgress({ jobId, progress: 0, status: 'failed' });
    console.error('[jobRunner] job failed', {
      sceneId,
      jobId,
      message,
      status: respStatus,
      response: respData
    });
  }
}

async function resumeJobInternal(job: Job) {
  const scene = getSceneById(job.sceneId);
  if (!scene) return;
  const settings = getSettings();
  const client = new OpenAICompatibleClient(settings);

  if (!job.remoteTaskId) {
    const errorMessage = 'Missing remoteTaskId';
    updateJob(job.id, { status: 'failed', errorMessage });
    updateScene(scene.id, { status: 'failed' });
    emitSceneProgress({ sceneId: scene.id, progress: 0, status: 'failed' });
    emitJobProgress({ jobId: job.id, progress: 0, status: 'failed' });
    return;
  }

  updateJob(job.id, { status: 'running' });
  updateScene(scene.id, { status: 'running' });
  emitSceneProgress({ sceneId: scene.id, progress: job.progress ?? 0, status: 'running' });
  emitJobProgress({ jobId: job.id, progress: job.progress ?? 0, status: 'running' });

  try {
    const pollResult = await pollUntilDone(client, job.remoteTaskId, progress => {
      updateJob(job.id, { progress });
      updateScene(scene.id, { progress });
      emitSceneProgress({ sceneId: scene.id, progress, status: 'running' });
      emitJobProgress({ jobId: job.id, progress, status: 'running' });
    }, settings.pollIntervalMs);

    await handleSuccess(scene, job.id, job.type as SceneType, pollResult);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Job failed';
    updateJob(job.id, { status: 'failed', errorMessage: message });
    updateScene(scene.id, { status: 'failed' });
    emitSceneProgress({ sceneId: scene.id, progress: 0, status: 'failed' });
    emitJobProgress({ jobId: job.id, progress: 0, status: 'failed' });
  }
}

export function startText2ImageBatch(sceneIds: string[], globalStyle: string): Promise<void> {
  refreshConcurrency();
  sceneIds.forEach(id => queue.add(() => runScene(id, 'text2image', globalStyle)));
  return queue.onIdle();
}

export function startImage2VideoBatch(sceneIds: string[]): Promise<void> {
  refreshConcurrency();
  sceneIds.forEach(id => queue.add(() => runScene(id, 'image2video')));
  return queue.onIdle();
}

export function resumeJob(job: Job): Promise<void> {
  refreshConcurrency();
  queue.add(() => resumeJobInternal(job));
  return queue.onIdle();
}

export function cancelJob(jobId: string): void {
  canceledJobs.add(jobId);
  updateJob(jobId, { status: 'canceled' });
}

export function getQueueStatus(): { running: number; pending: number } {
  const pending = queue.size;
  const running = queue.pending - queue.size;
  return { running, pending };
}

export function pauseQueue(): void {
  queue.pause();
}

export function resumeQueue(): void {
  queue.start();
}

export function clearPendingQueue(): void {
  queue.clear();
}
