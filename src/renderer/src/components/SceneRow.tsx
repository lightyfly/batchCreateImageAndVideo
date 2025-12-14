import { useEffect, useRef, useState } from 'react';
import { Scene } from '../types/scene';
import { useScenesStore } from '../store/scenesStore';
import { ipc } from '../lib/ipcClient';
import { ProgressBadge } from './ProgressBadge';
import { HistoryDrawer } from './HistoryDrawer';
import { useSettingsStore } from '../store/settingsStore';
import { Asset } from '../types/asset';

interface Props {
  scene: Scene;
  type: 'text2image' | 'image2video';
  selected: boolean;
  onSelect: (sceneId: string, checked: boolean) => void;
  globalStylePrompt?: string;
}

export function SceneRow({ scene, type, selected, onSelect, globalStylePrompt }: Props) {
  const updateScene = useScenesStore(s => s.updateScene);
  const [prompt, setPrompt] = useState(scene.prompt);
  const [name, setName] = useState(scene.name);
  const [openHistory, setOpenHistory] = useState(false);
  const settings = useSettingsStore(s => s.settings);
  const [thumbnails, setThumbnails] = useState<Asset[]>([]);

  const handlePromptBlur = async () => {
    if (prompt !== scene.prompt) {
      await updateScene(scene.id, { prompt });
    }
  };

  const handleInputImageChange = async (value: string) => {
    await updateScene(scene.id, { inputImagePath: value });
  };

  useEffect(() => {
    if (type !== 'text2image') return;
    ipc.getAssetsByScene(scene.id).then(res => {
      const imgs = (res || []).filter((a: Asset) => a.type === 'image').slice(0, 3);
      setThumbnails(imgs);
    });
  }, [scene.id, type]);

  const regenerate = async () => {
    if (type === 'text2image') {
      await ipc.regenerateT2I(scene.id, globalStylePrompt || '');
    } else {
      await ipc.regenerateI2V(scene.id);
    }
  };

  const cancel = async () => {
    await ipc.cancelJob(scene.id);
  };

  return (
    <div style={{ borderBottom: '1px solid #e5e7eb', padding: '8px 0' }}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <input type="checkbox" checked={selected} onChange={e => onSelect(scene.id, e.target.checked)} />
        <div style={{ flex: 1 }}>
          <input
            value={name}
            onChange={e => setName(e.target.value)}
            onBlur={async e => {
              if (e.target.value !== scene.name) {
                await updateScene(scene.id, { name: e.target.value });
              }
            }}
            style={{ fontWeight: 600, width: '100%', padding: 4, border: '1px solid #e5e7eb', borderRadius: 4 }}
          />
          <textarea
            value={prompt}
            onChange={e => setPrompt(e.target.value)}
            onBlur={handlePromptBlur}
            rows={2}
            style={{ width: '100%', marginTop: 4 }}
          />
          {type === 'image2video' && (
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 4 }}>
              <div style={{ flex: 1, padding: 6, background: '#f9fafb', border: '1px solid #e5e7eb', borderRadius: 4, minHeight: 36 }}>
                <div style={{ fontSize: 12, color: '#6b7280' }}>输入图路径</div>
                <div style={{ fontSize: 12, wordBreak: 'break-all' }}>{scene.inputImagePath || '未绑定'}</div>
              </div>
              <button
                onClick={() => {
                  const input = document.createElement('input');
                  input.type = 'file';
                  input.accept = 'image/*';
                  input.onchange = ev => {
                    const file = (ev.target as HTMLInputElement).files?.[0] as any;
                    const filePath = file?.path;
                    if (filePath) handleInputImageChange(filePath);
                  };
                  input.click();
                }}
              >
                变更
              </button>
            </div>
          )}
          {type === 'text2image' && settings?.globalRoles && settings.globalRoles.length > 0 && (
            <div style={{ fontSize: 12, color: '#6b7280', marginTop: 4 }}>
              匹配角色：
              {settings.globalRoles
                .filter(r => r.name && prompt.includes(r.name))
                .map(r => r.name)
                .join('、') || '无'}
            </div>
          )}
          {type === 'text2image' && thumbnails.length > 0 && (
            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
              {thumbnails.map(thumb => (
                <img
                  key={thumb.id}
                  src={`file://${thumb.localPath}`}
                  style={{ width: 64, height: 64, objectFit: 'cover', cursor: 'pointer', borderRadius: 6, border: '1px solid #e5e7eb' }}
                  onClick={() => ipc.openPath(thumb.localPath)}
                />
              ))}
            </div>
          )}
        </div>
        <div style={{ minWidth: 240 }}>
          <ProgressBadge status={scene.status} progress={scene.progress} />
          <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
            <button onClick={regenerate}>重新生成</button>
            <button onClick={() => setOpenHistory(true)}>历史</button>
            <button onClick={cancel}>取消</button>
          </div>
        </div>
      </div>
      <HistoryDrawer sceneId={scene.id} open={openHistory} onClose={() => setOpenHistory(false)} />
    </div>
  );
}
