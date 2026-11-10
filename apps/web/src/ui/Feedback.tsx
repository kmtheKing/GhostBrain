import {useId,type ReactNode} from 'react';
import {IconButton} from './Button';
export type Tone='info'|'success'|'warning'|'error';
export function Badge({children,tone}:{children:ReactNode;tone?:Tone}) {return <span className="gb-badge" data-tone={tone}>{children}</span>}
export function StatusIndicator({children,tone='info'}:{children:ReactNode;tone?:Tone}) {return <span className="gb-status" role="status" data-tone={tone}>{children}</span>}
export function Alert({title,children,tone='info'}:{title:string;children?:ReactNode;tone?:Tone}) {return <div className="gb-alert" data-tone={tone} role={tone==='error'?'alert':'status'}><strong>{title}</strong>{children&&<p>{children}</p>}</div>}
export function Toast({message,onDismiss}:{message:string;onDismiss:()=>void}) {return <div className="gb-alert gb-toast" role="status"><span>{message}</span><IconButton label="Dismiss notification" variant="ghost" onClick={onDismiss}>×</IconButton></div>}
export function Progress({label,value}:{label:string;value?:number}) {const id=useId(); const n=value===undefined?undefined:Math.max(0,Math.min(100,value)); return <div className="gb-progress"><label htmlFor={id}>{label}{n!==undefined&&` · ${n}%`}</label><progress id={id} max={100} value={n}/></div>}
export function EmptyState({title,children,action}:{title:string;children:ReactNode;action?:ReactNode}) {return <div className="gb-empty"><h3>{title}</h3><p>{children}</p>{action}</div>}

