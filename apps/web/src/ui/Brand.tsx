const mark=new URL('../../../../assets/logo.png',import.meta.url).href;
const lockup=new URL('../../../../assets/ghostbrain-horizontal-lockup.png',import.meta.url).href;
export function Brand({kind='mark'}:{kind?:'mark'|'lockup'}) {
 return <span className="gb-brand" data-kind={kind}><img src={kind==='mark'?mark:lockup} alt="GhostBrain" width={kind==='mark'?1024:1024} height={kind==='mark'?1024:409}/></span>;
}

