import { useEffect } from 'react';
import { ipc } from '../lib/ipcClient';
import { useSettingsStore } from '../store/settingsStore';

export function ProjectSwitcher() {
  const settings = useSettingsStore(s => s.settings);
  const loadSettings = useSettingsStore(s => s.loadSettings);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const createProject = async () => {
    const res = await ipc.createProject();
    if (res?.canceled) return;
    await loadSettings();
    alert(`已切换到项目目录：${res.projectDir}`);
  };

  return (
    <div style={{ border: '1px solid #e5e7eb', padding: 12, borderRadius: 8 }}>
      <div style={{ marginBottom: 8, fontWeight: 600 }}>项目管理</div>
      <div style={{ fontSize: 12, color: '#6b7280', marginBottom: 8 }}>
        当前项目：{settings?.currentProjectName || '默认项目'}
      </div>
      <div style={{ display: 'flex', gap: 8 }}>
        <button onClick={createProject} style={{ padding: '8px 12px' }}>
          选择/创建项目目录
        </button>
      </div>
      <div style={{ marginTop: 8, fontSize: 12, color: '#6b7280' }}>
        目录：{settings?.currentProjectDir || settings?.outputDir}
      </div>
    </div>
  );
}
