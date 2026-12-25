import {useId,type InputHTMLAttributes,type TextareaHTMLAttributes,type SelectHTMLAttributes,type ReactNode} from 'react';
type FieldMeta={label:string; hint?:string; error?:string};
export function Input({label,hint,error,id,...props}:InputHTMLAttributes<HTMLInputElement>&FieldMeta) {
 const uid=useId(); const fieldId=id||uid; return <div className="gb-field"><label htmlFor={fieldId}>{label}</label><input {...props} id={fieldId} className={`gb-input ${props.className||''}`} aria-invalid={!!error} aria-describedby={[props['aria-describedby'],(hint||error)?fieldId+'-help':undefined].filter(Boolean).join(' ')||undefined}/>{(hint||error)&&<p id={fieldId+'-help'} className={error?'gb-help gb-error':'gb-help'}>{error||hint}</p>}</div>;
}
export function Textarea({label,hint,error,id,...props}:TextareaHTMLAttributes<HTMLTextAreaElement>&FieldMeta) {
 const uid=useId(); const fieldId=id||uid; return <div className="gb-field"><label htmlFor={fieldId}>{label}</label><textarea rows={3} {...props} id={fieldId} className={`gb-input ${props.className||''}`} aria-invalid={!!error} aria-describedby={[props['aria-describedby'],(hint||error)?fieldId+'-help':undefined].filter(Boolean).join(' ')||undefined}/>{(hint||error)&&<p id={fieldId+'-help'} className={error?'gb-help gb-error':'gb-help'}>{error||hint}</p>}</div>;
}
export function Select({label,hint,error,id,children,...props}:SelectHTMLAttributes<HTMLSelectElement>&FieldMeta) {
 const uid=useId(); const fieldId=id||uid; return <div className="gb-field"><label htmlFor={fieldId}>{label}</label><select {...props} id={fieldId} className={`gb-input ${props.className||''}`} aria-invalid={!!error} aria-describedby={[props['aria-describedby'],(hint||error)?fieldId+'-help':undefined].filter(Boolean).join(' ')||undefined}>{children}</select>{(hint||error)&&<p id={fieldId+'-help'} className={error?'gb-help gb-error':'gb-help'}>{error||hint}</p>}</div>;
}
export function Switch({label,...props}:Omit<InputHTMLAttributes<HTMLInputElement>,'type'>&{label:ReactNode}) {
 return <label className="gb-switch"><input {...props} type="checkbox" role="switch"/><span>{label}</span></label>;
}

