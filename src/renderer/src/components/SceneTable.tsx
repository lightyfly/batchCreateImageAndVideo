import { useEffect, useState } from 'react';
import { useScenesStore } from '../store/scenesStore';
import { Scene } from '../types/scene';
import { SceneRow } from './SceneRow';

interface Props {
  type: 'text2image' | 'image2video';
  onSelectionChange?: (ids: string[]) => void;
  selectedIds?: string[];
  globalStylePrompt?: string;
}

export function SceneTable({ type, onSelectionChange, selectedIds = [], globalStylePrompt }: Props) {
  const scenes = useScenesStore(s => (type === 'text2image' ? s.text2imageScenes : s.image2videoScenes));
  const loadScenes = useScenesStore(s => s.loadScenes);
  const [selection, setSelection] = useState<string[]>(selectedIds);

  useEffect(() => {
    loadScenes(type);
  }, [loadScenes, type]);

  useEffect(() => {
    setSelection(selectedIds);
  }, [selectedIds]);

  const toggle = (id: string, checked: boolean) => {
    const next = checked ? Array.from(new Set([...selection, id])) : selection.filter(i => i !== id);
    setSelection(next);
    onSelectionChange?.(next);
  };

  const allSelected = scenes.length > 0 && selection.length === scenes.length;

  const toggleAll = (checked: boolean) => {
    const next = checked ? scenes.map(s => s.id) : [];
    setSelection(next);
    onSelectionChange?.(next);
  };

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
        <input type="checkbox" checked={allSelected} onChange={e => toggleAll(e.target.checked)} />
        <span>全选</span>
        <span style={{ color: '#6b7280', fontSize: 12 }}>共 {scenes.length} 条</span>
      </div>
      <div>
        {scenes.map(scene => (
          <SceneRow
            key={scene.id}
            scene={scene as Scene}
            type={type}
            selected={selection.includes(scene.id)}
            onSelect={toggle}
            globalStylePrompt={globalStylePrompt}
          />
        ))}
      </div>
    </div>
  );
}
