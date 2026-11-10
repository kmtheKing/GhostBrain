import {useId,useRef,useState,useEffect,useLayoutEffect,type ReactNode,type ReactElement,cloneElement} from 'react';
import {Button} from './Button';
export function Tabs({label,items,value,onChange}:{label:string;items:{id:string;label:string;content:ReactNode;disabled?:boolean}[];value:string;onChange:(id:string)=>void}) {
 const uid=useId(); const refs=useRef<(HTMLButtonElement|null)[]>([]);
 return <div><div role="tablist" aria-label={label} className="gb-tabs">{items.map((item,index)=><button key={item.id} ref={el=>{refs.current[index]=el}} role="tab" className="gb-tab" id={uid+item.id} aria-controls={uid+item.id+'-panel'} aria-selected={value===item.id} tabIndex={value===item.id?0:-1} disabled={item.disabled} onClick={()=>onChange(item.id)} onKeyDown={event=>{
 const enabled=items.map((v,i)=>!v.disabled?i:-1).filter(i=>i>=0);const pos=enabled.indexOf(index);let next:number|undefined;
 if(event.key==='ArrowRight')next=enabled[(pos+1)%enabled.length];if(event.key==='ArrowLeft')next=enabled[(pos-1+enabled.length)%enabled.length];if(event.key==='Home')next=enabled[0];if(event.key==='End')next=enabled.at(-1);
 if(next!==undefined){event.preventDefault();onChange(items[next].id);refs.current[next]?.focus()}
 }}>{item.label}</button>)}</div>{items.map(item=><div key={item.id} id={uid+item.id+'-panel'} role="tabpanel" aria-labelledby={uid+item.id} hidden={value!==item.id} tabIndex={0}>{item.content}</div>)}</div>;
}
export function Tooltip({text,children}:{text:string;children:ReactElement<any>}) {
 const id=useId();const [hovered,setHovered]=useState(false);const [focused,setFocused]=useState(false);const [dismissed,setDismissed]=useState(false);const open=(hovered||focused)&&!dismissed;const anchor=useRef<HTMLSpanElement>(null);const tip=useRef<HTMLSpanElement>(null);const [position,setPosition]=useState({left:8,top:8});
 useLayoutEffect(()=>{if(!open)return;const update=()=>{const a=anchor.current!.getBoundingClientRect();const t=tip.current!.getBoundingClientRect();setPosition({left:Math.max(8,Math.min(a.left,window.innerWidth-t.width-8)),top:Math.max(8,a.top-t.height-8)})};update();window.addEventListener('resize',update);window.addEventListener('scroll',update,true);return()=>{window.removeEventListener('resize',update);window.removeEventListener('scroll',update,true)}},[open]);
 return <span ref={anchor} className="gb-tooltip-wrap" onMouseEnter={()=>{setHovered(true);setDismissed(false)}} onMouseLeave={()=>setHovered(false)} onFocus={()=>{setFocused(true);setDismissed(false)}} onBlur={()=>setFocused(false)} onKeyDown={event=>{if(event.key==='Escape')setDismissed(true)}}>{cloneElement(children,{'aria-describedby':[children.props['aria-describedby'],open?id:undefined].filter(Boolean).join(' ')||undefined})}{open&&<span ref={tip} id={id} role="tooltip" className="gb-tooltip" style={position}>{text}</span>}</span>;
}
export function DropdownMenu({label,items}:{label:string;items:{label:string;onSelect:()=>void;disabled?:boolean}[]}) {
 const [open,setOpen]=useState(false);const root=useRef<HTMLDivElement>(null);const id=useId();
 const focusItem=(last=false)=>{const buttons=root.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)');if(buttons?.length)buttons[last?buttons.length-1:0].focus()};
 useEffect(()=>{if(!open)return;focusItem();const outside=(e:PointerEvent)=>{if(!root.current?.contains(e.target as Node))setOpen(false)};document.addEventListener('pointerdown',outside);return()=>document.removeEventListener('pointerdown',outside)},[open]);
 const close=()=>{setOpen(false);root.current?.querySelector<HTMLButtonElement>('[aria-haspopup]')?.focus()};
 return <div ref={root} className="gb-menu-wrap" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setOpen(false)}}><Button variant="secondary" aria-haspopup="menu" aria-expanded={open} aria-controls={open?id:undefined} onClick={()=>setOpen(!open)} onKeyDown={e=>{if(e.key==='ArrowDown'){e.preventDefault();setOpen(true);if(open)focusItem()}}}>{label} ▾</Button>{open&&<div id={id} role="menu" aria-label={label} className="gb-menu" onKeyDown={e=>{
 if(e.key==='Escape'){e.preventDefault();close();return}const list=Array.from(root.current!.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)'));const n=list.indexOf(document.activeElement as HTMLButtonElement);let next:number|undefined;if(e.key==='ArrowDown')next=(n+1)%list.length;if(e.key==='ArrowUp')next=(n-1+list.length)%list.length;if(e.key==='Home')next=0;if(e.key==='End')next=list.length-1;if(next!==undefined){e.preventDefault();list[next]?.focus()}
 }}>{items.map(item=><button key={item.label} role="menuitem" tabIndex={-1} disabled={item.disabled} onClick={()=>{close();item.onSelect()}}>{item.label}</button>)}</div>}</div>;
}

