import {useEffect,useRef,useState} from 'react'
import mqtt from 'mqtt'
// Los mensajes viajan cifrados de extremo a extremo por un intermediario público. Nadie se conecta a la PC de nadie.
const BROKER='wss://broker.emqx.io:8084/mqtt'
const b64=(b:ArrayBuffer|Uint8Array)=>btoa(String.fromCharCode(...new Uint8Array(b as any))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=/g,'')
const un=(s:string)=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))
const EC={name:'ECDH',namedCurve:'P-256'}
const topic=async(pub:string)=>'cocoaflux/v1/'+b64(await crypto.subtle.digest('SHA-256',un(pub)))
async function identity(){
  const saved=localStorage.getItem('p2p-id')
  if(saved){const {jwk,pub}=JSON.parse(saved);return{pub,priv:await crypto.subtle.importKey('jwk',jwk,EC,false,['deriveKey'])}}
  const k=await crypto.subtle.generateKey(EC,true,['deriveKey']),pub=b64(await crypto.subtle.exportKey('raw',k.publicKey))
  localStorage.setItem('p2p-id',JSON.stringify({jwk:await crypto.subtle.exportKey('jwk',k.privateKey),pub}))
  return{pub,priv:k.privateKey}
}
const keyFor=async(me:any,pub:string)=>crypto.subtle.deriveKey({name:'ECDH',public:await crypto.subtle.importKey('raw',un(pub),EC,false,[])},me.priv,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
export default function Online(){
  const [data,setData]=useState<any>(()=>JSON.parse(localStorage.getItem('p2p-data')??'{"name":"","friends":{},"sent":[]}'))
  const [open,setOpen]=useState(false),[me,setMe]=useState<any>(null),[up,setUp]=useState(false),[code,setCode]=useState(''),[to,setTo]=useState(''),[text,setText]=useState(''),[req,setReq]=useState<any>(null)
  const ref=useRef(data);ref.current=data
  const net=useRef<any>(null),seen=useRef(new Set<string>())
  useEffect(()=>localStorage.setItem('p2p-data',JSON.stringify(data)),[data])
  const add=(pub:string,name:string,msg?:any)=>setData((d:any)=>{const f=d.friends[pub]??{name,msgs:[]};return{...d,sent:d.sent.filter((p:string)=>p!==pub),friends:{...d.friends,[pub]:{name:f.name,msgs:msg?[...f.msgs,msg].slice(-200):f.msgs}}}})
  useEffect(()=>{
    let client:any,dead=false
    identity().then(async id=>{
      if(dead)return
      setMe(id);const inbox=await topic(id.pub)
      client=mqtt.connect(BROKER);net.current=client
      client.on('connect',()=>{setUp(true);client.subscribe(inbox,{qos:1})})
      client.on('close',()=>setUp(false))
      client.on('message',async(_t:string,raw:any)=>{
        try{
          if(raw.length>8000)return
          const p=JSON.parse(raw.toString())
          const m=JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:un(p.iv)},await keyFor(id,p.from),un(p.ct))))
          if(m.to!==id.pub||Math.abs(Date.now()-m.at)>300000||seen.current.has(m.id))return
          seen.current.add(m.id)
          const d=ref.current,name=String(m.name??'Amigo').slice(0,30)
          if(m.type==='req'&&!d.friends[p.from])setReq({pub:p.from,name})
          if(m.type==='ok'&&d.sent.includes(p.from))add(p.from,name)
          if(m.type==='msg'&&d.friends[p.from])add(p.from,name,{mine:false,text:String(m.text).slice(0,1000),at:m.at})
        }catch{ /* mensaje ajeno o alterado */ }
      })
    })
    return()=>{dead=true;client?.end()}
  },[])
  const send=async(pub:string,body:object)=>{
    const iv=crypto.getRandomValues(new Uint8Array(12))
    const plain=JSON.stringify({...body,to:pub,name:ref.current.name||'Amigo',at:Date.now(),id:crypto.randomUUID()})
    const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},await keyFor(me,pub),new TextEncoder().encode(plain))
    net.current.publish(await topic(pub),JSON.stringify({from:me.pub,iv:b64(iv),ct:b64(ct)}),{qos:1})
  }
  const request=async()=>{
    const pub=code.trim()
    try{if(!up||pub===me.pub)throw 0;await send(pub,{type:'req'});setData((d:any)=>({...d,sent:[...d.sent,pub]}));setCode('');alert('Solicitud enviada')}
    catch{alert('Revisa el código y tu conexión')}
  }
  const chat=async()=>{const t=text.trim();if(!t||!up)return;setText('');await send(to,{type:'msg',text:t});add(to,'',{mine:true,text:t,at:Date.now()})}
  const accept=async()=>{add(req.pub,req.name);await send(req.pub,{type:'ok'});setReq(null)}
  const friend=data.friends[to]
  return <>
    <div className="friend"><button onClick={()=>setOpen(!open)}>🌎 Amigos online {up?'🟢':'🔴'}</button>
      {open&&<div className="box">
        <input placeholder="Tu nombre" value={data.name} onChange={e=>setData({...data,name:e.target.value.slice(0,30)})}/>
        <button onClick={()=>navigator.clipboard.writeText(me?.pub??'')}>Copiar mi código</button>
        <input placeholder="Código de tu amigo" value={code} onChange={e=>setCode(e.target.value)}/><button onClick={request}>Agregar amigo</button>
        {Object.entries(data.friends).map(([pub,f]:any)=><button key={pub} onClick={()=>setTo(pub)}>💬 {f.name}</button>)}
        {friend&&<><div className="p2p">{friend.msgs.map((m:any,i:number)=><p key={i} className={m.mine?'mine':''}>{m.text}</p>)}</div>
          <input placeholder={'Mensaje para '+friend.name} value={text} onChange={e=>setText(e.target.value)} onKeyDown={e=>e.key==='Enter'&&chat()}/></>}
      </div>}</div>
    {req&&<div className="toast" role="alert"><b>{req.name}</b> quiere agregarte
      <div><button onClick={accept}>Sí</button><button onClick={()=>setReq(null)}>No</button></div></div>}
  </>
}
