import Papa from 'papaparse';
import { SceneInput } from './ipcClient';

type CsvRow = Record<string, string>;

export function parseCsvScenes(content: string): SceneInput[] {
  const parsed = Papa.parse<CsvRow>(content.trim(), { header: true });
  return parsed.data
    .filter(row => !!row.prompt || !!row['Prompt'])
    .map(row => ({
      name: row.name || row.Name,
      prompt: row.prompt || row.Prompt || '',
      negativePrompt: row.negativePrompt || row.NegativePrompt,
      stylePrompt: row.stylePrompt || row.StylePrompt
    }));
}

export function parseJsonScenes(content: string): SceneInput[] {
  const data = JSON.parse(content);
  if (Array.isArray(data)) {
    return data as SceneInput[];
  }
  return [];
}
