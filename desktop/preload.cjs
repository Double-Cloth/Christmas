const {contextBridge,ipcRenderer}=require('electron')

let fullscreen=false
contextBridge.exposeInMainWorld('desktop',{
  ready:()=>ipcRenderer.send('scene-ready'),
  toggle:()=>ipcRenderer.send('toggle-fullscreen'),
  isFullscreen:()=>fullscreen,
  onFullscreen:callback=>{
    ipcRenderer.on('fullscreen',(_event,value)=>{
      fullscreen=value
      callback(value)
    })
  },
  onMinimize:callback=>{
    ipcRenderer.on('minimize',(_event,value)=>callback(value))
  },
})
