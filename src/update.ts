
// Avisa si en GitHub Releases hay una versión más nueva
const env=(import.meta as any).env
const num=(v:string)=>v.replace(/^v/,'').split('-')[0].split('.').reduce((t,x)=>t*1000+Number(x),0)
export async function checkUpdate(){
  if(!env.VITE_REPO)return
  try{
    const r=await fetch(`https://api.github.com/repos/${env.VITE_REPO}/releases/latest`)
    if(!r.ok)return
    const rel=await r.json()
    if(num(rel.tag_name)>num(env.VITE_VERSION)&&confirm(`Hay una nueva versión (${rel.tag_name}). ¿Descargarla ahora?`))window.open(rel.html_url)
  }catch{ /* sin internet: se sigue normal */ }
}
