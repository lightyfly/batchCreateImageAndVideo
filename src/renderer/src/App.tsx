import { useState } from 'react';
import { Text2ImagePage } from './pages/Text2ImagePage';
import { Image2VideoPage } from './pages/Image2VideoPage';
import { SettingsPage } from './pages/SettingsPage';

const tabs = [
  { key: 'text2image', label: '图生图', component: <Text2ImagePage /> },
  { key: 'image2video', label: '图生视频', component: <Image2VideoPage /> },
  { key: 'settings', label: '设置', component: <SettingsPage /> }
];

export function App() {
  const [active, setActive] = useState('text2image');

  return (
    <div style={{ fontFamily: 'Inter, sans-serif', padding: 16 }}>
      <header style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        {tabs.map(tab => (
          <button
            key={tab.key}
            onClick={() => setActive(tab.key)}
            style={{
              padding: '8px 12px',
              borderRadius: 6,
              border: active === tab.key ? '2px solid #2563eb' : '1px solid #e5e7eb',
              background: active === tab.key ? '#eff6ff' : '#fff'
            }}
          >
            {tab.label}
          </button>
        ))}
      </header>
      <main>{tabs.find(t => t.key === active)?.component}</main>
    </div>
  );
}
