import {useRef} from 'react';
import {ArrowUp} from 'lucide-react';
import {Button} from '../../../../../web/src/ui';

export function Composer({value,onChange,onSubmit,busy,modelReady}:{value:string;onChange:(value:string)=>void;onSubmit:()=>void;busy:boolean;modelReady:boolean}) {
 const composing=useRef(false);
 return <div className="gb-composer-wrap"><form className="gb-composer" onSubmit={event=>{event.preventDefault();onSubmit()}}>
  <textarea aria-label="Ask GhostBrain" aria-describedby="composer-help" rows={2} value={value} onChange={event=>onChange(event.target.value)} placeholder={modelReady?'Ask a question or search your files…':'Search your indexed files…'} onCompositionStart={()=>{composing.current=true}} onCompositionEnd={()=>{composing.current=false}} onKeyDown={event=>{if(event.key==='Enter'&&!event.shiftKey&&!event.nativeEvent.isComposing&&!composing.current){event.preventDefault();if(!busy&&value.trim())onSubmit()}}}/>
  <div className="gb-composer-actions"><span id="composer-help">Enter to {modelReady?'send':'search'} · Shift+Enter for a new line</span><Button type="submit" disabled={!value.trim()||busy} aria-busy={busy||undefined}>{busy?'Working…':modelReady?'Send':'Search'}<ArrowUp size={16} aria-hidden="true"/></Button></div>
 </form></div>;
}
