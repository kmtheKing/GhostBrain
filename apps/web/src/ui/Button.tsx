import type { ButtonHTMLAttributes } from 'react';
export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> { variant?: 'primary'|'secondary'|'ghost'|'danger'; loading?: boolean }
export function Button({variant='primary',loading=false,disabled,children,className='',type='button',...props}:ButtonProps) {
 return <button {...props} type={type} data-variant={variant} disabled={disabled||loading} aria-busy={loading||undefined} className={`gb-button ${className}`}>{loading ? 'Working…' : children}</button>;
}
export function IconButton({label,children,className='',...props}:ButtonProps & {label:string}) {
 return <Button {...props} aria-label={label} className={`gb-icon-button ${className}`}>{children}</Button>;
}

