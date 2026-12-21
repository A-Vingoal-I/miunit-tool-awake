import { contextBridge, ipcRenderer } from 'electron'
import type { Api, Status } from '../shared.ts'

const api: Api = {
  status: () => ipcRenderer.invoke('status'),
  setMode: (mode) => ipcRenderer.invoke('set-mode', mode),
  setLanguage: (choice) => ipcRenderer.invoke('set-language', choice),
  check: (asAdministrator) => ipcRenderer.invoke('check', asAdministrator),
  lockScreen: () => ipcRenderer.invoke('lock-screen'),
  fit: (height) => ipcRenderer.send('fit', height),
  hide: () => ipcRenderer.send('hide'),
  quit: () => ipcRenderer.send('quit'),
  openWebsite: () => ipcRenderer.send('open-website'),
  onStatus(listener) {
    const receive = (_event: unknown, status: Status) => listener(status)
    ipcRenderer.on('status', receive)
    return () => void ipcRenderer.off('status', receive)
  },
}
contextBridge.exposeInMainWorld('keepAwake', api)
