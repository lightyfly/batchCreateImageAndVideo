import { useEffect, useState } from 'react';
import { SceneTable } from '../components/SceneTable';
import { ImportScenesButtons } from '../components/ImportScenesButtons';
import { GlobalStylePanel } from '../components/GlobalStylePanel';
import { ApiConfigPanel } from '../components/ApiConfigPanel';
import { useScenesStore } from '../store/scenesStore';
import { ipc } from '../lib/ipcClient';
import { useSettingsStore } from '../store/settingsStore';
import { ProjectSwitcher } from '../components/ProjectSwitcher';
import { QueueStatusBar } from '../components/QueueStatusBar';

export function Text2ImagePage() {
  const globalStylePrompt = useScenesStore(s => s.globalStylePrompt);
  const scenes = useScenesStore(s => s.text2imageScenes);
  const [selected, setSelected] = useState<string[]>([]);
  const deleteScenes = useScenesStore(s => s.deleteScenes);
  const clearByType = useScenesStore(s => s.clearByType);
  const createScene = useScenesStore(s => s.createScene);
  const settings = useSettingsStore(s => s.settings);
  const loadSettings = useSettingsStore(s => s.loadSettings);
  const updateSettings = useSettingsStore(s => s.updateSettings);
  const roles = settings?.globalRoles || [];

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const startBatch = async () => {
    const ids = selected.length ? selected : scenes.map(s => s.id);
    if (!ids.length) {
      alert('请先导入场景');
      return;
    }
    try {
      await ipc.startT2IBatch(ids, globalStylePrompt);
      alert(`已提交 ${ids.length} 条文生图任务`);
    } catch (e) {
      alert('提交任务失败，请查看控制台');
      console.error(e);
    }
  };

  return (
    <div>
      <div style={{ display: 'grid', gap: 12 }}>
        <ProjectSwitcher />
        <GlobalStylePanel />
        <ApiConfigPanel mode="text2image" />
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <label>
            每次生成张数
            <input
              type="number"
              min={1}
              max={10}
              value={settings?.text2imageCount ?? 1}
              onChange={e => updateSettings({ text2imageCount: Number(e.target.value) || 1 })}
              style={{ width: 100, marginLeft: 8 }}
            />
          </label>
          <label>
            分辨率
            <select
              value={settings?.text2imageSize ?? '1:1'}
              onChange={e => updateSettings({ text2imageSize: e.target.value })}
              style={{ marginLeft: 8 }}
            >
              <option value="1:1">1:1</option>
              <option value="9:16">9:16（竖屏）</option>
              <option value="16:9">16:9（横屏）</option>
            </select>
          </label>
        </div>
        <div style={{ border: '1px solid #e5e7eb', padding: 8, borderRadius: 8 }}>
          <div style={{ fontWeight: 600, marginBottom: 8 }}>全局角色（提示词包含角色名时附带对应图片，仅用于图生图请求）</div>
          {roles.map((role, idx) => (
            <div key={idx} style={{ display: 'flex', gap: 8, marginBottom: 8, alignItems: 'center' }}>
              <input
                placeholder="角色名"
                value={role.name}
                onChange={e => {
                  const next = [...roles];
                  next[idx] = { ...next[idx], name: e.target.value };
                  updateSettings({ globalRoles: next });
                }}
                style={{ flex: 1, padding: 6 }}
              />
              <input
                placeholder="图片路径"
                value={role.imagePath}
                onChange={e => {
                  const next = [...roles];
                  next[idx] = { ...next[idx], imagePath: e.target.value };
                  updateSettings({ globalRoles: next });
                }}
                style={{ flex: 2, padding: 6 }}
              />
              <button
                onClick={() => {
                  const input = document.createElement('input');
                  input.type = 'file';
                  input.accept = 'image/*';
                  input.onchange = ev => {
                    const file = (ev.target as HTMLInputElement).files?.[0] as any;
                    const filePath = file?.path;
                    if (filePath) {
                      const next = [...roles];
                      next[idx] = { ...next[idx], imagePath: filePath };
                      updateSettings({ globalRoles: next });
                    }
                  };
                  input.click();
                }}
              >
                选择图片
              </button>
              <button
                onClick={() => {
                  const next = roles.filter((_, i) => i !== idx);
                  updateSettings({ globalRoles: next });
                }}
              >
                删除
              </button>
            </div>
          ))}
          <button
            onClick={() => updateSettings({ globalRoles: [...roles, { name: '', imagePath: '' }] })}
            style={{ padding: '6px 10px', marginTop: 4 }}
          >
            新增角色
          </button>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <ImportScenesButtons type="text2image" />
          <button onClick={() => createScene('text2image')}>新增空场景</button>
          <button onClick={() => deleteScenes(selected, 'text2image')} disabled={!selected.length}>
            删除选中
          </button>
          <button onClick={() => clearByType('text2image')} disabled={!scenes.length}>
            清空全部
          </button>
        </div>
        <button onClick={startBatch} style={{ padding: '8px 12px', width: 160 }}>
          开始批量生成
        </button>
        <QueueStatusBar />
        <SceneTable type="text2image" onSelectionChange={setSelected} selectedIds={selected} globalStylePrompt={globalStylePrompt} />
      </div>
    </div>
  );
}
