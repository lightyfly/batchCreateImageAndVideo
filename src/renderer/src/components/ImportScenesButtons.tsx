import { parseCsvScenes, parseJsonScenes } from '../lib/importers';
import { useScenesStore } from '../store/scenesStore';
import { SceneType } from '../types/scene';

interface Props {
  type: SceneType;
}

export function ImportScenesButtons({ type }: Props) {
  const importScenes = useScenesStore(s => s.importScenes);

  const onFileChange = (file?: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const content = reader.result?.toString() || '';
      let scenes;
      if (file.name.endsWith('.csv')) {
        scenes = parseCsvScenes(content);
      } else {
        scenes = parseJsonScenes(content);
      }
      await importScenes(type, scenes);
    };
    reader.readAsText(file);
  };

  return (
    <label style={{ display: 'inline-block' }}>
      <span
        style={{
          padding: '8px 12px',
          borderRadius: 6,
          cursor: 'pointer',
          border: '1px solid #e5e7eb',
          background: '#fff',
          color: '#111827',
          fontWeight: 500
        }}
      >
        导入场景（CSV / JSON）
      </span>
      <div style={{ fontSize: 12, color: '#4b5563', marginTop: 6 }}>支持列：name / prompt / negativePrompt / stylePrompt</div>
      <input type="file" accept=".csv,.json" style={{ display: 'none' }} onChange={e => onFileChange(e.target.files?.[0])} />
    </label>
  );
}
