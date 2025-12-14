import { useEffect, useState } from 'react';
import { useSettingsStore } from '../store/settingsStore';
import { AppSettings } from '../types/settings';
import { ipc } from '../lib/ipcClient';

export function SettingsPage() {
  const { settings, loadSettings, updateSettings } = useSettingsStore();
  const [form, setForm] = useState<AppSettings | null>(null);
  const [extraText2Image, setExtraText2Image] = useState('{}');
  const [extraImage2Video, setExtraImage2Video] = useState('{}');
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);
  const [testDebug, setTestDebug] = useState<any>(null);
  const [roles, setRoles] = useState<{ name: string; imagePath: string }[]>([]);

  useEffect(() => {
    loadSettings();
  }, []);

  useEffect(() => {
    if (settings) {
      setForm(settings);
      setExtraText2Image(JSON.stringify(settings.extraParamsText2Image ?? {}, null, 2));
      setExtraImage2Video(JSON.stringify(settings.extraParamsImage2Video ?? {}, null, 2));
      setRoles(settings.globalRoles || []);
    }
  }, [settings]);

  if (!form) {
    return <div>正在加载设置...</div>;
  }

  const updateField = (key: keyof AppSettings, value: any) => {
    setForm(prev => (prev ? { ...prev, [key]: value } : prev));
  };

  const applyBaseUrlPreset = (provider: 'apicore' | 'aicso' | 'google', url: string, model: string) => {
    updateField('provider', provider);
    updateField('baseUrl', url);
    updateField('text2imageModel', model);
    if (provider === 'google') {
      updateField('image2videoModel', 'veo-3.1-generate-preview');
    } else if (provider === 'apicore') {
      updateField('image2videoModel', 'veo3.1-components');
    } else if (provider === 'aicso') {
      updateField('image2videoModel', 'veo3.1-components');
    }
  };

  const save = async () => {
    try {
      const patch = {
        ...form,
        globalRoles: roles,
        extraParamsText2Image: JSON.parse(extraText2Image || '{}'),
        extraParamsImage2Video: JSON.parse(extraImage2Video || '{}')
      } as AppSettings;
      await updateSettings(patch);
      setSaveMessage('保存成功');
      setTimeout(() => setSaveMessage(null), 3000);
    } catch (err) {
      alert('额外参数 JSON 格式不正确');
    }
  };

  const testConnection = async () => {
    setTesting(true);
    setTestResult(null);
    setTestDebug(null);
    console.debug('[settingsPage] testConnection click', { baseUrl: form?.baseUrl, hasApiKey: !!form?.apiKey });
    try {
      const res = await ipc.testSettingsConnection();
      setTestResult(res.ok ? `测试通过：${res.message || ''}` : `测试失败：${res.message || ''}`);
      setTestDebug(res.debug);
      console.debug('[settingsPage] testConnection result', res);
    } catch (e) {
      const msg = e instanceof Error ? e.message : '请求异常';
      setTestResult(`测试失败：${msg}`);
      console.error('[settingsPage] testConnection error', e);
    } finally {
      setTesting(false);
    }
  };

  return (
    <div style={{ display: 'grid', gap: 8, maxWidth: 640 }}>
      <label>
        服务提供商
        <select
          value={form.provider || 'apicore'}
          onChange={e => updateField('provider', e.target.value as any)}
          style={{ width: '100%', padding: 8 }}
        >
          <option value="apicore">apicore（默认，返回图片 URL）</option>
          <option value="aicso">aicso（返回 base64 或 URL）</option>
          <option value="google">Google 原生（x-goog-api-key）</option>
        </select>
      </label>
      <label>
        基础 URL
        <div style={{ display: 'flex', gap: 8 }}>
          <input value={form.baseUrl} onChange={e => updateField('baseUrl', e.target.value)} style={{ flex: 1, padding: 8 }} />
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              onClick={() => applyBaseUrlPreset('apicore', 'https://api.apicore.ai/v1/', 'nano-banana-vip')}
            >
              apicore
            </button>
            <button
              type="button"
              onClick={() => applyBaseUrlPreset('aicso', 'https://api.aicso.top/v1/', 'gemini-2.0-flash-preview-image-generation')}
            >
              aicso
            </button>
            <button
              type="button"
              onClick={() => applyBaseUrlPreset('google', 'https://generativelanguage.googleapis.com/v1beta', 'gemini-2.5-flash-image')}
            >
              Google
            </button>
          </div>
        </div>
      </label>
      <label>
        API Key
        <input value={form.apiKey} onChange={e => updateField('apiKey', e.target.value)} style={{ width: '100%', padding: 8 }} />
      </label>
      <label>
        文生图模型
        <input
          value={form.text2imageModel}
          onChange={e => updateField('text2imageModel', e.target.value)}
          style={{ width: '100%', padding: 8 }}
        />
      </label>
      <label>
        文生图生成张数（n）
        <input
          type="number"
          min={1}
          max={10}
          value={form.text2imageCount}
          onChange={e => updateField('text2imageCount', Number(e.target.value))}
          style={{ width: '100%', padding: 8 }}
        />
      </label>
      <label>
        文生图分辨率（size）
        <select value={form.text2imageSize} onChange={e => updateField('text2imageSize', e.target.value)} style={{ width: '100%', padding: 8 }}>
          <option value="1:1">1:1</option>
          <option value="9:16">9:16（竖屏）</option>
          <option value="16:9">16:9（横屏）</option>
        </select>
      </label>
      <label>
        文生图系统提示词
        <textarea
          rows={3}
          value={form.text2imageSystemPrompt}
          onChange={e => updateField('text2imageSystemPrompt', e.target.value)}
          style={{ width: '100%', padding: 8 }}
        />
      </label>
      <div style={{ border: '1px solid #e5e7eb', padding: 8, borderRadius: 8 }}>
        <div style={{ fontWeight: 600, marginBottom: 8 }}>全局角色（提示词包含角色名时会附带对应图片）</div>
        {roles.map((role, idx) => (
          <div key={idx} style={{ display: 'flex', gap: 8, marginBottom: 8, alignItems: 'center' }}>
            <input
              placeholder="角色名"
              value={role.name}
              onChange={e => {
                const next = [...roles];
                next[idx] = { ...next[idx], name: e.target.value };
                setRoles(next);
              }}
              style={{ flex: 1, padding: 6 }}
            />
            <input
              placeholder="图片路径"
              value={role.imagePath}
              onChange={e => {
                const next = [...roles];
                next[idx] = { ...next[idx], imagePath: e.target.value };
                setRoles(next);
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
                    setRoles(next);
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
                setRoles(next);
              }}
            >
              删除
            </button>
          </div>
        ))}
        <button onClick={() => setRoles([...roles, { name: '', imagePath: '' }])} style={{ padding: '6px 10px', marginTop: 4 }}>
          新增角色
        </button>
      </div>
      <label>
        图生视频模型
        <input
          value={form.image2videoModel}
          onChange={e => updateField('image2videoModel', e.target.value)}
          style={{ width: '100%', padding: 8 }}
        />
      </label>
      <label>
        并发数
        <input
          type="number"
          value={form.concurrency}
          onChange={e => updateField('concurrency', Number(e.target.value))}
          style={{ width: '100%', padding: 8 }}
        />
      </label>
      <label>
        轮询间隔（毫秒）
        <input
          type="number"
          value={form.pollIntervalMs}
          onChange={e => updateField('pollIntervalMs', Number(e.target.value))}
          style={{ width: '100%', padding: 8 }}
        />
      </label>
      <label>
        输出目录
        <input value={form.outputDir} onChange={e => updateField('outputDir', e.target.value)} style={{ width: '100%', padding: 8 }} />
      </label>
      <label>
        额外参数（文生图）
        <textarea
          rows={3}
          value={extraText2Image}
          onChange={e => setExtraText2Image(e.target.value)}
          style={{ width: '100%', padding: 8, fontFamily: 'monospace' }}
        />
      </label>
      <label>
        额外参数（图生视频）
        <textarea
          rows={3}
          value={extraImage2Video}
          onChange={e => setExtraImage2Video(e.target.value)}
          style={{ width: '100%', padding: 8, fontFamily: 'monospace' }}
        />
      </label>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <button onClick={save} style={{ padding: '8px 12px', width: 120 }}>保存</button>
        <button onClick={testConnection} disabled={testing} style={{ padding: '8px 12px' }}>
          {testing ? '测试中...' : '测试接口连通性'}
        </button>
        {saveMessage && <span style={{ color: '#16a34a', fontSize: 12 }}>{saveMessage}</span>}
        {testResult && <span style={{ color: testResult.includes('失败') ? '#dc2626' : '#16a34a', fontSize: 12 }}>{testResult}</span>}
      </div>
      {testDebug && (
        <pre style={{ background: '#f3f4f6', padding: 8, fontSize: 12, borderRadius: 6 }}>
{JSON.stringify(testDebug, null, 2)}
        </pre>
      )}
    </div>
  );
}
