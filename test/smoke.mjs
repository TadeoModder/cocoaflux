// Arranca el servidor real, crea una cuenta y un servidor, y comprueba el estado
import {spawn} from 'node:child_process'
import {rmSync} from 'node:fs'
import WebSocket from 'ws'
rmSync('test-data.json',{force:true})
const srv=spawn(process.execPath,['--import','tsx','server/index.ts'],{env:{...process.env,PORT:'8099',DATA:'test-data.json'},stdio:'inherit'})
const end=(code,msg)=>{console.log(msg);srv.kill();rmSync('test-data.json',{force:true});process.exit(code)}
setTimeout(()=>end(1,'Tiempo agotado'),20000)
const connect=()=>new Promise(ok=>{const w=new WebSocket('ws://localhost:8099');w.on('open',()=>ok(w));w.on('error',()=>setTimeout(()=>ok(connect()),500))})
const ws=await connect()
let n=0
const call=(a,args={})=>new Promise((ok,no)=>{const id=++n
  const read=raw=>{const m=JSON.parse(raw);if(m.id!==id)return;ws.off('message',read);m.err?no(Error(m.err)):ok(m.res)}
  ws.on('message',read);ws.send(JSON.stringify({...args,a,id}))})
try{
  await call('register',{email:'test@coco.dev',name:'test',pass:'clave-segura-123',avatar:''})
  await call('createServer',{name:'Prueba',tag:'ci',icon:''})
  const st=await call('state')
  if(st.servers[0]?.name!=='Prueba')throw Error('El servidor no se guardó')
  end(0,'Prueba del servidor correcta')
}catch(e){end(1,e.message)}
