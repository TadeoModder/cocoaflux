import {lang,setLang} from './i18n'
export default function Lang(){return <select aria-label="Idioma" value={lang} onChange={e=>setLang(e.target.value)}><option value="es">Español</option><option value="en">English</option><option value="pt">Português</option></select>}
