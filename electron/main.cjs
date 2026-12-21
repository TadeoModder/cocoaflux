const {app,BrowserWindow,shell}=require('electron'),path=require('path')
if(!app.requestSingleInstanceLock())app.quit()
else app.whenReady().then(()=>{
  // Servidor Node incluido: solo acepta conexiones de esta PC
  process.env.HOST='127.0.0.1'
  process.env.DATA=path.join(app.getPath('userData'),'data.json')
  require('../dist-server/server.cjs')
  const w=new BrowserWindow({width:1200,height:760,autoHideMenuBar:true})
  w.webContents.setWindowOpenHandler(({url})=>{if(url.startsWith('https://'))shell.openExternal(url);return{action:'deny'}})
  w.loadFile(path.join(__dirname,'../dist/index.html'))
})
app.on('window-all-closed',()=>app.quit())
