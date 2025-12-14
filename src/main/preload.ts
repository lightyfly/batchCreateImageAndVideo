import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('api', {
  invoke: (channel: string, payload?: any) => ipcRenderer.invoke(channel, payload),
  on: (channel: string, cb: (data: any) => void) => ipcRenderer.on(channel, (_event, data) => cb(data))
});
