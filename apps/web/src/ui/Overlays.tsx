import {useEffect,useId,useRef,type ReactNode} from 'react';
import {IconButton} from './Button';
export interface DialogProps {open:boolean;onClose:()=>void;title:string;description?:string;children:ReactNode}
export function Dialog({open,onClose,title,description,children,drawer=false}:DialogProps&{drawer?:boolean}) {
 const ref=useRef<HTMLDialogElement>(null);const id=useId();const closeRef=useRef(onClose);closeRef.current=onClose;
 useEffect(()=>{const el=ref.current!;if(open&&!el.open){el.showModal()}else if(!open&&el.open)el.close();return()=>{if(el.open)el.close()}},[open]);
 return <dialog ref={ref} className="gb-dialog gb-ui" data-drawer={drawer} aria-labelledby={id} aria-describedby={description?id+'-desc':undefined} onCancel={event=>{event.preventDefault();closeRef.current()}} onClose={()=>{if(open)closeRef.current()}}><div className="gb-dialog-head"><h2 id={id}>{title}</h2><IconButton label={drawer?'Close drawer':'Close dialog'} variant="ghost" onClick={onClose}>×</IconButton></div>{description&&<p id={id+'-desc'} className="gb-muted">{description}</p>}{children}</dialog>;
}
export function Drawer(props:DialogProps){return <Dialog {...props} drawer/>}

