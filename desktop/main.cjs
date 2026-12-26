const { app, BrowserWindow, ipcMain, Menu, screen, session } = require('electron')
const path = require('node:path')

app.commandLine.appendSwitch('disable-background-networking')

app.whenReady().then(async () => {
  Menu.setApplicationMenu(null)
  const {width,height} = screen.getPrimaryDisplay().workAreaSize
  const w = Math.round(Math.min(width*.88,height*1.47,1680))
  const win = new BrowserWindow({
    width: w,
    height: Math.round(w*9/16),
    minWidth: 360,
    minHeight: 360,
    useContentSize: true,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#071426',
    title: '星落圣诞夜',
    icon: path.join(__dirname, 'star.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      partition: 'starfall',
    },
  })
  // 桌面窗口始终只读包内文件。断网限制仅作用于本程序的临时会话。
  const local = session.fromPartition('starfall')
  local.enableNetworkEmulation({offline:true})
  local.setPermissionRequestHandler((_contents,_permission,answer)=>answer(false))
  local.webRequest.onHeadersReceived((details,callback)=>{
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [
          "default-src 'self' file:; img-src 'self' file: data:; style-src 'self' file: 'unsafe-inline'; connect-src 'none'; object-src 'none'; base-uri 'none'",
        ],
      },
    })
  })
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}))
  win.webContents.on('will-navigate',event=>event.preventDefault())
  ipcMain.on('toggle-fullscreen',event=>{
    if(event.sender===win.webContents)win.setFullScreen(!win.isFullScreen())
  })
  for(const [event,value] of [['enter-full-screen',true],['leave-full-screen',false]]) {
    win.on(event,()=>win.webContents.send('fullscreen',value))
  }
  win.on('minimize',()=>win.webContents.send('minimize',true))
  win.on('restore',()=>win.webContents.send('minimize',false))
  ipcMain.once('scene-ready',()=>win.show())
  await win.loadFile(path.join(__dirname,'..','dist','index.html'),{
    query:process.argv.includes('--low')?{quality:'low'}:{},
    hash:process.argv.includes('--album')?'album':'',
  })
})
app.on('window-all-closed',()=>app.quit())
