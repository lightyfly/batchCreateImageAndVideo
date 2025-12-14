import fs from 'fs';
import path from 'path';
import os from 'os';
import axios from 'axios';

function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export function ensureDir(p: string): void {
  if (!fs.existsSync(p)) {
    fs.mkdirSync(p, { recursive: true });
  }
}

export async function downloadToFile(url: string, outPath: string): Promise<void> {
  ensureDir(path.dirname(outPath));
  const maxAttempts = 3;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await axios.get(url, { responseType: 'stream' });
      const writer = fs.createWriteStream(outPath);
      await new Promise<void>((resolve, reject) => {
        response.data.pipe(writer);
        writer.on('finish', () => resolve());
        writer.on('error', reject);
      });
      return;
    } catch (error) {
      if (attempt === maxAttempts) {
        throw error;
      }
      await sleep(2 ** attempt * 200);
    }
  }
}

export function listImagesInFolder(folder: string): string[] {
  if (!fs.existsSync(folder)) return [];
  const files = fs.readdirSync(folder);
  const allowed = ['.png', '.jpg', '.jpeg', '.webp', '.gif'];
  return files
    .filter(f => allowed.includes(path.extname(f).toLowerCase()))
    .sort()
    .map(f => path.join(folder, f));
}

export function getDefaultRootDir(): string {
  return path.join(os.homedir(), 'Documents', 'BatchGenStudio');
}

export function makeText2ImageOutDir(sceneId: string, root?: string): string {
  const base = root || getDefaultRootDir();
  const dir = base;
  ensureDir(dir);
  return dir;
}

export function makeImage2VideoOutDir(sceneId: string, root?: string): string {
  const base = root || getDefaultRootDir();
  const dir = base;
  ensureDir(dir);
  return dir;
}
