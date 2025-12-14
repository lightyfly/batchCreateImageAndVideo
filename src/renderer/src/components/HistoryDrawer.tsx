import { useEffect, useState } from 'react';
import { ipc } from '../lib/ipcClient';
import { Asset } from '../types/asset';

interface Props {
  sceneId: string;
  open: boolean;
  onClose: () => void;
}

export function HistoryDrawer({ sceneId, open, onClose }: Props) {
  const [assets, setAssets] = useState<Asset[]>([]);

  useEffect(() => {
    if (!open) return;
    ipc.getAssetsByScene(sceneId).then(setAssets);
  }, [open, sceneId]);

  if (!open) return null;

  return (
    <div
      style={{
        position: 'fixed',
        right: 0,
        top: 0,
        height: '100%',
        width: 360,
        background: '#fff',
        boxShadow: '-2px 0 8px rgba(0,0,0,0.1)',
        padding: 12,
        overflowY: 'auto'
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h3>历史结果</h3>
        <button onClick={onClose}>关闭</button>
      </div>
      <div style={{ display: 'grid', gap: 8 }}>
        {assets.map(asset => (
          <div key={asset.id} style={{ border: '1px solid #e5e7eb', padding: 8 }}>
            <div style={{ fontSize: 12 }}>{asset.type}</div>
            <div style={{ wordBreak: 'break-all', fontSize: 12 }}>{asset.localPath}</div>
            <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
              <button onClick={() => ipc.openPath(asset.localPath)}>打开</button>
              <button onClick={() => ipc.showItemInFolder(asset.localPath)}>在访达中显示</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
