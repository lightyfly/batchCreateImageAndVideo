import { useState } from 'react';
import { SceneTable } from '../components/SceneTable';
import { ImportScenesButtons } from '../components/ImportScenesButtons';
import { ApiConfigPanel } from '../components/ApiConfigPanel';
import { ImportImagesButtons } from '../components/ImportImagesButtons';
import { useScenesStore } from '../store/scenesStore';
import { ipc } from '../lib/ipcClient';
import { QueueStatusBar } from '../components/QueueStatusBar';
import { ProjectSwitcher } from '../components/ProjectSwitcher';

export function Image2VideoPage() {
  const scenes = useScenesStore(s => s.image2videoScenes);
  const [selected, setSelected] = useState<string[]>([]);
  const deleteScenes = useScenesStore(s => s.deleteScenes);
  const clearByType = useScenesStore(s => s.clearByType);
  const createScene = useScenesStore(s => s.createScene);

  const startBatch = async () => {
    const ids = selected.length ? selected : scenes.map(s => s.id);
    if (!ids.length) {
      alert('请先导入场景');
      return;
    }
    const missing = scenes.filter(s => ids.includes(s.id) && !s.inputImagePath);
    if (missing.length) {
      alert('请为所选场景都绑定输入图片');
      return;
    }
    try {
      await ipc.startI2VBatch(ids);
      alert(`已提交 ${ids.length} 条图生视频任务`);
    } catch (e) {
      alert('提交任务失败，请查看控制台');
      console.error(e);
    }
  };

  return (
    <div>
      <div style={{ display: 'grid', gap: 12 }}>
        <ProjectSwitcher />
        <ApiConfigPanel mode="image2video" />
        <ImportScenesButtons type="image2video" />
        <ImportImagesButtons sceneIds={selected.length ? selected : scenes.map(s => s.id)} />
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={() => createScene('image2video')}>新增空场景</button>
          <button onClick={() => deleteScenes(selected, 'image2video')} disabled={!selected.length}>
            删除选中
          </button>
          <button onClick={() => clearByType('image2video')} disabled={!scenes.length}>
            清空全部
          </button>
        </div>
        <button onClick={startBatch} style={{ padding: '8px 12px', width: 160 }}>
          开始批量生成
        </button>
        <QueueStatusBar />
        <SceneTable type="image2video" onSelectionChange={setSelected} selectedIds={selected} />
      </div>
    </div>
  );
}
