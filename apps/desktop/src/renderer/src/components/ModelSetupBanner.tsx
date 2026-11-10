import {Cpu,X} from 'lucide-react';
import {Button,IconButton} from '../../../../../web/src/ui';
export function ModelSetupBanner({onSetup,onDismiss}:{onSetup:()=>void;onDismiss:()=>void}) {
 return <section className="gb-model-banner" aria-label="Local model setup"><Cpu size={20} aria-hidden="true"/><div><strong>Search now. Add AI when you’re ready.</strong><p>No local model is ready. You can still search indexed files.</p></div><div className="gb-model-actions"><Button variant="secondary" onClick={onSetup}>Set up AI</Button><IconButton label="Dismiss model setup notice" variant="ghost" onClick={onDismiss}><X size={16}/></IconButton></div></section>;
}
