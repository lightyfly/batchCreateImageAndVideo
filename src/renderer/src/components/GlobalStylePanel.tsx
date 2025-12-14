import { useScenesStore } from '../store/scenesStore';

export function GlobalStylePanel() {
  const globalStylePrompt = useScenesStore(s => s.globalStylePrompt);
  const setGlobalStylePrompt = useScenesStore(s => s.setGlobalStylePrompt);

  return (
    <div style={{ border: '1px solid #e5e7eb', padding: 12, borderRadius: 8, marginBottom: 12 }}>
      <h3 style={{ margin: '0 0 8px 0' }}>全局风格提示</h3>
      <textarea
        value={globalStylePrompt}
        onChange={e => setGlobalStylePrompt(e.target.value)}
        rows={3}
        style={{ width: '100%', padding: 8 }}
        placeholder="可选：为所有文生图场景添加统一的风格描述"
      />
    </div>
  );
}
