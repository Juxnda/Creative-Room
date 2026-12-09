import { app, BrowserWindow, globalShortcut, ipcMain, net, protocol, session, shell } from 'electron'
import { existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import { join, normalize } from 'node:path'
import { randomUUID } from 'node:crypto'
import { pathToFileURL } from 'node:url'

// La interfaz se sirve con un protocolo propio (app://) y no con file://.
// Las imágenes del usuario (colecciones, galería) se sirven con crmedia://.
protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
  { scheme: 'crmedia', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } }
])

// mismo nombre (y misma carpeta de datos) en desarrollo y en la app instalada
app.setName('Creative Room')

const isDev = !app.isPackaged && !!process.env.ELECTRON_RENDERER_URL
const rendererDir = join(__dirname, '../renderer')

// ---------- almacenamiento local (JSON) ----------
const dataDir = (): string => app.getPath('userData')
const dataFile = (): string => join(dataDir(), 'creative-room-data.json')
const mediaDir = (): string => {
  const d = join(dataDir(), 'media')
  if (!existsSync(d)) mkdirSync(d, { recursive: true })
  return d
}
let cache: Record<string, string> | null = null
function loadData(): Record<string, string> {
  if (cache) return cache
  try {
    cache = JSON.parse(readFileSync(dataFile(), 'utf-8'))
  } catch {
    cache = {}
  }
  return cache as Record<string, string>
}
let saveTimer: NodeJS.Timeout | null = null
function saveNow(): void {
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = null
  const tmp = dataFile() + '.tmp'
  writeFileSync(tmp, JSON.stringify(cache ?? {}), 'utf-8')
  renameSync(tmp, dataFile())
}
function scheduleSave(): void {
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = setTimeout(saveNow, 250)
}

ipcMain.handle('store:get', (_e, key: string) => loadData()[key] ?? null)
ipcMain.handle('store:set', (_e, key: string, value: string) => {
  loadData()[key] = value
  scheduleSave()
})
ipcMain.handle('store:remove', (_e, key: string) => {
  delete loadData()[key]
  scheduleSave()
})

const SAFE_EXT = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif'])
ipcMain.handle('media:save', (_e, bytes: Uint8Array, ext: string) => {
  const e = SAFE_EXT.has(ext.toLowerCase()) ? ext.toLowerCase() : 'png'
  const name = `${randomUUID()}.${e}`
  writeFileSync(join(mediaDir(), name), Buffer.from(bytes))
  return `crmedia://files/${name}`
})
ipcMain.handle('media:delete', (_e, url: string) => {
  const name = url.split('/').pop() ?? ''
  if (!/^[\w-]+\.\w+$/.test(name)) return
  const p = join(mediaDir(), name)
  if (existsSync(p)) unlinkSync(p)
})

function registerProtocols(): void {
  protocol.handle('app', (request) => {
    const { pathname } = new URL(request.url)
    const relative = decodeURIComponent(pathname === '/' ? '/index.html' : pathname)
    const filePath = normalize(join(rendererDir, relative))
    if (!filePath.startsWith(rendererDir)) return new Response('Not found', { status: 404 })
    return net.fetch(pathToFileURL(filePath).toString())
  })
  protocol.handle('crmedia', (request) => {
    const name = decodeURIComponent(new URL(request.url).pathname.split('/').pop() ?? '')
    if (!/^[\w-]+\.\w+$/.test(name)) return new Response('Not found', { status: 404 })
    const file = join(mediaDir(), name)
    if (!existsSync(file)) return new Response('Not found', { status: 404 })
    const ext = name.split('.').pop()!.toLowerCase()
    const type = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif' }[ext] ?? 'application/octet-stream'
    // se permite leer los píxeles desde la app (para extraer paletas)
    return new Response(readFileSync(file), { headers: { 'content-type': type, 'access-control-allow-origin': '*', 'cache-control': 'max-age=31536000' } })
  })
}

// YouTube rechaza reproductores incrustados sin un origen identificable.
function setYouTubeReferer(): void {
  session.defaultSession.webRequest.onBeforeSendHeaders(
    { urls: ['https://www.youtube.com/*', 'https://www.youtube-nocookie.com/*'] },
    (details, callback) => {
      details.requestHeaders['Referer'] = 'https://creative-room.app/'
      callback({ requestHeaders: details.requestHeaders })
    }
  )
}

let mainWindow: BrowserWindow | null = null

function createWindow(): void {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1100,
    minHeight: 700,
    show: false,
    backgroundColor: '#1c1a33',
    title: 'Creative Room',
    autoHideMenuBar: true,
    icon: join(__dirname, '../../resources/icon.png'),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })
  mainWindow = win
  win.once('ready-to-show', () => win.show())
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url)
    return { action: 'deny' }
  })
  if (isDev) win.loadURL(process.env.ELECTRON_RENDERER_URL as string)
  else win.loadURL('app://creative-room/index.html')
}

app.whenReady().then(() => {
  app.setAppUserModelId('com.juxnda.creativeroom')
  registerProtocols()
  setYouTubeReferer()
  createWindow()
  // Nota rápida desde cualquier lugar: Ctrl+Shift+N
  globalShortcut.register('CommandOrControl+Shift+N', () => {
    if (!mainWindow) return
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.show()
    mainWindow.focus()
    mainWindow.webContents.send('quick-note')
  })
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('will-quit', () => {
  globalShortcut.unregisterAll()
  // guardar lo pendiente antes de cerrar
  if (saveTimer) saveNow()
})
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
