import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import {createRequire} from 'node:module';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {performance} from 'node:perf_hooks';

const repo=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),out=path.dirname(fileURLToPath(import.meta.url));
const require=createRequire(path.join(repo,'apps/desktop/package.json'));
const esbuild=require(path.join(repo,'node_modules/.pnpm/esbuild@0.25.12/node_modules/esbuild'));
const Database=require('better-sqlite3-multiple-ciphers');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'gb-relay-security-'));
const report={date:'2026-11-05',scope:'Live Chrome companion + isolated source-level desktop RelayClient; no desktop UI certification',checks:[],metrics:{},wire:{},cleanup:{}};
const checks=report.checks,frames=[],wait=ms=>new Promise(r=>setTimeout(r,ms));
const now=()=>performance.now();
let chrome,cdp,desktop,db,adapter,deadline;
const hashSources=()=>{const files={};function walk(p){for(const e of fs.readdirSync(p,{withFileTypes:true})){const f=path.join(p,e.name);if(e.isDirectory())walk(f);else if(e.isFile())files[path.relative(repo,f)]=crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')}};['apps/desktop/src','apps/web/src','packages/core/src','packages/shared-types/src'].forEach(r=>walk(path.join(repo,r)));return files};
const before=hashSources();
const add=(name,status,detail)=>{checks.push({name,status,detail});console.log(`${status} ${name}`)};
async function until(fn,ms=20000){const end=now()+ms;while(now()<end){const v=await fn();if(v)return v;await wait(50)}throw Error('Bounded wait expired')}
class CDP{
 async start(url){this.ws=new WebSocket(url);this.pending=new Map();this.id=0;this.listeners=[];this.ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const p=this.pending.get(m.id);if(p){this.pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result)}}else for(const fn of this.listeners)fn(m)};await new Promise((r,j)=>{this.ws.onopen=r;this.ws.onerror=j});}
 send(method,params={}){const id=++this.id;return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{this.pending.delete(id);reject(Error('CDP timeout '+method))},20000);this.pending.set(id,{resolve:v=>{clearTimeout(timer);resolve(v)},reject:e=>{clearTimeout(timer);reject(e)}});this.ws.send(JSON.stringify({id,method,params}))})}
 async evaluate(expression){const x=await this.send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(x.exceptionDetails)throw Error(x.exceptionDetails.text);return x.result.value}
}
try{
 deadline=setTimeout(()=>{console.error('Global audit deadline');chrome?.kill();process.exitCode=1;},180000);
 const request=now();try{const response=await fetch('https://ghostbrain.kamalmoayed.workers.dev/remote',{signal:AbortSignal.timeout(15000)});report.metrics.liveHttpMs=now()-request;report.liveHttp={status:response.status,contentType:response.headers.get('content-type')};await response.text();add('Live HTTP',response.ok?'PASS':'FAIL',report.liveHttp)}catch(e){add('Live HTTP','BLOCKED',e.message)}
 const bundle=path.join(temp,'native.cjs');
 await esbuild.build({stdin:{contents:`export {RelayClient} from './apps/desktop/src/main/relay-client.ts';export {generateDeviceIdentity,generatePairingCode} from './packages/core/src/index.ts';export {SCHEMA_V1,SCHEMA_V2} from './apps/desktop/src/main/db/schema.ts';`,resolveDir:repo},bundle:true,format:'cjs',platform:'node',outfile:bundle,plugins:[{name:'qa-entrypoints',setup(b){b.onResolve({filter:/^electron$/},()=>({path:'electron',namespace:'qa'}));b.onLoad({filter:/.*/,namespace:'qa'},()=>({contents:'export const safeStorage = null;',loader:'js'}));b.onResolve({filter:/workers\/worker-manager\.js$/},()=>({path:'manager',namespace:'manager'}));b.onLoad({filter:/.*/,namespace:'manager'},()=>({contents:'export class WorkerManager { static getInstance(){ return globalThis.qaWorker; } }',loader:'js'}))}}]});
 const api=require(bundle);db=new Database(path.join(temp,'relay.sqlite'));db.exec(api.SCHEMA_V1);db.exec(api.SCHEMA_V2);
 const identity=api.generateDeviceIdentity(),session='security-qa-'+crypto.randomUUID(),invitation=api.generatePairingCode();
 db.prepare('INSERT INTO pairing_sessions(user_code,device_code_hash,fingerprint,expires_at,created_at) VALUES(?,?,?,?,?)').run(invitation.userCode,invitation.deviceCodeHash,identity.fingerprint,invitation.expiresAt,Date.now());
 const sentinel='SYNTHETIC_HISTORY_'+crypto.randomUUID();
 db.prepare("INSERT INTO chat_messages(id,conversation_id,role,content,citations,is_archived,created_at) VALUES('audit-history','default','assistant',?,'[]',0,?)").run(sentinel,Date.now());
 globalThis.qaWorker={getRuntimeStatus:async()=>({modelLoaded:false,tier:'SEARCH_ONLY'}),streamChat:async()=>{throw Error('Model has not been initialized')}};
 desktop=new api.RelayClient('wss://ghostbrain-relay.kamalmoayed.workers.dev',session,identity);desktop.setDatabase(db);
 const start=now();desktop.start();await until(()=>desktop.getStatus().connected,20000);report.metrics.desktopSocketConnectMs=now()-start;
 const originalSend=desktop.sendWireMessage.bind(desktop);desktop.sendWireMessage=m=>{frames.push({direction:'desktop-sent',time:now(),raw:JSON.stringify(m)});return originalSend(m)};
 const originalReceive=desktop.handleIncomingMessage.bind(desktop);desktop.handleIncomingMessage=raw=>{frames.push({direction:'desktop-received',time:now(),raw});return originalReceive(raw)};
 const profile=path.join(temp,'chrome');fs.mkdirSync(profile);chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--no-first-run','--disable-sync','--disable-extensions','--disable-background-networking','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{windowsHide:true,stdio:'ignore'});
 await until(()=>fs.existsSync(path.join(profile,'DevToolsActivePort')));const port=fs.readFileSync(path.join(profile,'DevToolsActivePort'),'utf8').split('\n')[0];
 const target=await(await fetch(`http://127.0.0.1:${port}/json/new?about:blank`,{method:'PUT'})).json();cdp=new CDP();await cdp.start(target.webSocketDebuggerUrl);await cdp.send('Network.enable');
 cdp.listeners.push(m=>{if(m.method==='Network.webSocketFrameSent'||m.method==='Network.webSocketFrameReceived')frames.push({direction:m.method.endsWith('Sent')?'browser-sent':'browser-received',time:now(),raw:m.params.response.payloadData});});
 await cdp.send('Page.enable');await cdp.send('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.setItem('ghostbrain_session_id',${JSON.stringify(session)});localStorage.setItem('ghostbrain_relay_url','wss://ghostbrain-relay.kamalmoayed.workers.dev');`});
 const nav=now();await cdp.send('Page.navigate',{url:'https://ghostbrain.kamalmoayed.workers.dev/remote'});await until(()=>cdp.evaluate(`!!document.querySelector('#remote-question')`),25000);report.metrics.companionReadyMs=now()-nav;
 report.liveUi=await cdp.evaluate(`({title:document.title,body:document.body.innerText.slice(0,6000),url:location.href})`);
 await cdp.evaluate(`(()=>{const b=[...document.querySelectorAll('button')].find(e=>e.textContent.includes('Enter desktop invitation'));if(!b)throw Error('Pairing button absent');b.click()})()`);await until(()=>cdp.evaluate(`!!document.querySelector('#desktop-pairing-code')`));
 await cdp.evaluate(`(()=>{const e=document.querySelector('#desktop-pairing-code');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,${JSON.stringify(invitation.userCode)});e.dispatchEvent(new Event('input',{bubbles:true}));})()`);
 const pairingStart=now();await cdp.evaluate(`document.querySelector('#desktop-pairing-code').closest('form').requestSubmit()`);
 try{await until(()=>cdp.evaluate(`!document.querySelector('#remote-question').disabled`),25000);report.metrics.pairingReadyMs=now()-pairingStart;add('Handshake','PASS','Live deployed Chrome UI paired using fresh GB-XXXX-XXXX invitation in isolated room');}catch(e){report.pairingUi=await cdp.evaluate(`document.body.innerText.slice(-2500)`);add('Handshake','FAIL',report.pairingUi);throw Error('Live manual pairing failed')}
 add('Encrypted history hydration',await cdp.evaluate(`document.body.innerText.includes(${JSON.stringify(sentinel)})`)?'PASS':'FAIL','Synthetic persisted history rendered from actual deployed companion');
 const devices=db.prepare("SELECT fingerprint,status FROM paired_devices WHERE status='active'").all();add('Device record visibility',devices.length===1?'PASS':'FAIL','Actual isolated desktop SQLite record; desktop Connected Devices UI not exercised');
 report.metrics.authorizedDeviceRecordMs=now()-pairingStart;
 // Genuine inference through existing isolated QA adapter; source-level manager bridge is disclosed.
 try{const {createSourceAdapter}=await import(pathToFileURL(path.join(repo,'scripts/qa/source-adapter.mjs')).href);adapter=await createSourceAdapter({repo,temp:path.join(temp,'model'),mode:'local'});const loaded=await adapter.manager.hotLoadModel('D:/GhostBrainData/models/qwen2.5-0.5b-instruct-q4_k_m.gguf');if(!loaded.success)throw Error(loaded.reason);globalThis.qaWorker=adapter.manager;
  const query='Reply with the single word ORCHID.';let decision,token,done;desktop.once('message_received',()=>decision=now());desktop.once('stream_token',()=>token=now());desktop.once('stream_done',()=>done=now());
  const queryStart=now();await cdp.evaluate(`(()=>{const e=document.querySelector('#remote-question');Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(e,${JSON.stringify(query)});e.dispatchEvent(new Event('input',{bubbles:true}));})()`);await cdp.evaluate(`document.querySelector('#remote-question').closest('form').requestSubmit()`);await until(()=>done,65000);const rendered=await until(()=>cdp.evaluate(`document.body.innerText.includes('ORCHID')`),15000);report.metrics.queryDecisionMs=decision-queryStart;report.metrics.firstHostTokenMs=token-queryStart;report.metrics.hostDoneMs=done-queryStart;report.metrics.renderObservedMs=now()-queryStart;report.metrics.hostDoneToObservedRenderMs=now()-done;add('Q&A Sync',rendered?'PASS':'FAIL','Actual local GGUF through existing isolated source manager adapter, real deployed relay/UI; render timing is polling observation bound, not exact browser paint');
 }catch(e){add('Q&A Sync','BLOCKED',e.message)}
 const dataFrame=frames.find(f=>f.direction==='browser-sent'&&JSON.parse(f.raw).type==='DATA');
 if(dataFrame){const count=db.prepare('SELECT COUNT(*) n FROM chat_messages').get().n;await desktop.handleIncomingMessage(dataFrame.raw);await wait(200);add('Replay rejection',db.prepare('SELECT COUNT(*) n FROM chat_messages').get().n===count?'PASS':'FAIL','Replayed own captured encrypted browser DATA against native receiver; no new persisted message');}
 const fp=devices[0]?.fingerprint;if(fp){const revokeStart=now();db.prepare("UPDATE paired_devices SET status='revoked' WHERE fingerprint=?").run(fp);desktop.revokePairedDevice(fp);await until(()=>cdp.evaluate(`document.querySelector('#remote-question').disabled`),10000);report.metrics.revokeToDisabledMs=now()-revokeStart;add('Device Revocation','PASS','Native revoke plus persisted revoked record caused live browser chat lockout; desktop UI not exercised');await cdp.send('Page.reload');await wait(2000);add('Revoked reconnect denial',await cdp.evaluate(`document.querySelector('#remote-question').disabled`)?'PASS':'FAIL','Reload remains unauthenticated; saved pin cleared by revocation');}
 const applicationFrames=frames.map(f=>{try{return JSON.parse(f.raw)}catch{return {type:'non-json'}}});report.wire={observedFrames:frames.length,types:[...new Set(applicationFrames.map(f=>f.type))],plaintextHistorySeen:frames.some(f=>f.raw.includes(sentinel)),plaintextSyncInit:applicationFrames.some(f=>f.type==='SYNC_INIT'),allDataEnvelopesHaveCiphertext:applicationFrames.filter(f=>f.type==='DATA').every(f=>f.payload?.ciphertext&&f.payload?.tag&&f.payload?.iv)};add('Wire confidentiality',!report.wire.plaintextHistorySeen&&!report.wire.plaintextSyncInit&&report.wire.allDataEnvelopesHaveCiphertext?'PASS':'FAIL',report.wire);
}catch(error){report.error=error.message;for(const name of ['Handshake','Device Revocation','Q&A Sync'])if(!checks.some(c=>c.name===name))add(name,'BLOCKED',error.message)}finally{
 clearTimeout(deadline);try{await adapter?.close()}catch(e){report.cleanup.model=e.message}try{desktop?.stop()}catch{}try{db?.close()}catch{}try{await cdp?.send('Browser.close')}catch{}cdp?.ws?.close();chrome?.kill();await wait(800);
 report.sourcePreservation={count:Object.keys(before).length,unchanged:JSON.stringify(before)===JSON.stringify(hashSources())};
 if(path.dirname(path.resolve(temp))!==path.resolve(os.tmpdir())||!path.basename(temp).startsWith('gb-relay-security-'))throw Error('Cleanup containment failed');try{fs.rmSync(temp,{recursive:true,force:true,maxRetries:10,retryDelay:200});report.cleanup.tempDeleted=!fs.existsSync(temp)}catch(e){report.cleanup.error=e.message}
 for(const c of checks)if(c.name==='Handshake'&&typeof c.detail==='string')c.detail=c.detail.replace(/GB-[A-Z0-9]{4}-[A-Z0-9]{4}/g,'[REDACTED]');delete report.pairingUi;
 fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));process.exitCode=checks.some(c=>c.status==='FAIL')?1:checks.some(c=>c.status==='BLOCKED')?2:0;
}
