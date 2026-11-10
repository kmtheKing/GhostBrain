/** Render text only. Never interpret returned text as HTML or filesystem links. */
export function sourceName(path:string) { return path.split(/[\\/]/).filter(Boolean).pop()||'Source'; }
export function isSearchResponse(text:string) { return text.startsWith('[GhostBrain Fast Search Results - Vault Search]')||text.startsWith('No indexed document chunks matched this query.'); }
export function readableMessage(text:string,paths:string[]=[]) {
 let result=text;
 if(isSearchResponse(text)) {
  result=result.replace('[GhostBrain Fast Search Results - Vault Search]\n','');
  result=result.replace(/^.*<!--\s*FILE:.*$/gm,'').replace(/^\s*PAGE:\s*\d+\s*(?:-->)?\s*$/gm,'');
  result=result.replace(/(\[S\d+\]) \*\*([^*]+)\*\*/g,(_,tag,path)=>`${tag} ${sourceName(path)}`);
  for(const path of paths.filter(Boolean))result=result.split(path).join(sourceName(path));
 }
 return result;
}
export function MessageContent({text,paths=[]}:{text:string;paths?:string[]}) {
 const readable=readableMessage(text,paths);
 const blocks=readable.split(/(```[\s\S]*?(?:```|$))/g);
 return <div className="gb-message-content">{blocks.map((block,index)=>block.startsWith('```')?<pre key={index}><code>{block.replace(/^```[^\n]*\n?/,'').replace(/```$/,'')}</code></pre>:<div key={index}>{block}</div>)}</div>;
}
