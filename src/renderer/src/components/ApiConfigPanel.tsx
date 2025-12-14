import { useEffect, useState } from 'react';
import { useSettingsStore } from '../store/settingsStore';
import { AppSettings } from '../types/settings';

interface Props {
  mode: 'text2image' | 'image2video';
}

export function ApiConfigPanel({ mode }: Props) {
  const settings = useSettingsStore(s => s.settings);
  const loadSettings = useSettingsStore(s => s.loadSettings);
  const updateSettings = useSettingsStore(s => s.updateSettings);
  const [model, setModel] = useState('');
  const title = mode === 'text2image' ? '接口配置（图生图）' : '接口配置（图生视频）';

  useEffect(() => {
    loadSettings();
  }, []);

  useEffect(() => {
    if (!settings) return;
    const modelKey = mode === 'text2image' ? 'text2imageModel' : 'image2videoModel';
    setModel((settings as any)[modelKey] || '');
  }, [settings, mode]);

  const save = async () => {
    const patch: Partial<AppSettings> = mode === 'text2image'
      ? { text2imageModel: model }
      : { image2videoModel: model };
    await updateSettings(patch);
  };

  return (
    <div style={{ border: '1px solid #e5e7eb', padding: 12, borderRadius: 8, marginBottom: 12 }}>
      <h3 style={{ margin: '0 0 8px 0' }}>{title}</h3>
      <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
        <label style={{ flex: 1 }}>
          <div style={{ fontSize: 12, marginBottom: 4 }}>模型</div>
          <input value={model} onChange={e => setModel(e.target.value)} style={{ width: '100%', padding: 8 }} />
        </label>
      </div>
      <label style={{ display: 'block', marginBottom: 8 }}>
        <div style={{ fontSize: 12, marginBottom: 4, color: '#6b7280' }}>目前仅需填写模型名称，其他参数请在“设置”页的额外参数中配置</div>
      </label>
      <button onClick={save} style={{ padding: '8px 12px' }}>
        保存接口配置
      </button>
    </div>
  );
}
