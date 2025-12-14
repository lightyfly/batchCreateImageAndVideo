import { ipc } from '../lib/ipcClient';

interface Props {
  sceneIds: string[];
}

export function ImportImagesButtons({ sceneIds }: Props) {
  const importFolder = async () => {
    const folderPath = window.prompt('选择包含图片的文件夹路径');
    if (!folderPath) return;
    await ipc.importI2VFolder(folderPath, sceneIds);
  };

  const importFromHistory = async () => {
    const ids = window.prompt('请输入要复用的文生图资产ID（逗号分隔）');
    if (!ids) return;
    const assetIds = ids.split(',').map(i => i.trim()).filter(Boolean);
    await ipc.importI2VFromHistory(assetIds, sceneIds);
  };

  return (
    <div style={{ display: 'flex', gap: 8 }}>
      <button onClick={importFolder}>从文件夹导入图片</button>
      <button onClick={importFromHistory}>从文生图历史导入</button>
    </div>
  );
}
