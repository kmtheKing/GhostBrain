const {app,BrowserWindow}=require('electron');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const qa=__dirname,out=path.resolve(qa,'../../outputs/ux-v2-phase07'),profile=fs.mkdtempSync(qa+'/profile-');
app.setPath('userData',profile);process.env.GHOSTBRAIN_MODELS_DIR=profile+'/models';fs.mkdirSync(process.env.GHOSTBRAIN_MODELS_DIR);
let api,worker,watcher,win,db;const checks=[];const wait=ms=>new Promise(r=>setTimeout(r,ms));
const run=code=>win.webContents.executeJavaScript(code,true);const assert=(value,reason)=>{if(!value)throw Error(reason)};
async function until(fn){for(let n=0;n<150;n++){if(await fn())return;await wait(100)}throw Error('UI wait timed out')}
async function test(name,fn){try{checks.push({name,status:'PASS',detail:await fn()})}catch(error){checks.push({name,status:'FAIL',error:error.message})}}
async function shot(name){win.show();await wait(250);const capture=await win.webContents.debugger.sendCommand('Page.captureScreenshot',{format:'png'});const bytes=Buffer.from(capture.data,'base64');assert(bytes.length>0,'Empty screenshot');fs.writeFileSync(out+'/screenshots/'+name+'.png',bytes)}
async function click(selector){await run(`document.querySelector(${JSON.stringify(selector)}).focus();document.querySelector(${JSON.stringify(selector)}).click()`);await wait(100)}
async function key(keyCode,modifiers=[]){win.webContents.sendInputEvent({type:'keyDown',keyCode,modifiers});win.webContents.sendInputEvent({type:'keyUp',keyCode,modifiers});await wait(80)}
async function enter(shift=false){await win.webContents.debugger.sendCommand('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',text:'\r',unmodifiedText:'\r',modifiers:shift?8:0,windowsVirtualKeyCode:13,nativeVirtualKeyCode:13});await win.webContents.debugger.sendCommand('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',modifiers:shift?8:0,windowsVirtualKeyCode:13,nativeVirtualKeyCode:13});await wait(100)}
async function input(text){await run(`document.querySelector('[aria-label="Ask GhostBrain"]').focus()`);await win.webContents.debugger.sendCommand('Input.insertText',{text});await wait(100)}

async function finishSetup(){
 for(let step=0;step<5;step++){
  if(!await run(`!!document.querySelector('.gb-setup-dialog[open]')`))return;
  await until(()=>run(`!![...document.querySelectorAll('.gb-setup-dialog[open] button')].find(b=>['Get started','Continue','Open GhostBrain'].includes(b.textContent.trim())&&!b.disabled)`));
  await run(`[...document.querySelectorAll('.gb-setup-dialog[open] button')].find(b=>['Get started','Continue','Open GhostBrain'].includes(b.textContent.trim())&&!b.disabled).click()`);
  await wait(350);
 }
 await until(()=>run(`!document.querySelector('.gb-setup-dialog[open]')`));
}

app.whenReady().then(async()=>{try{
 api=await import(pathToFileURL(qa+'/native-api.mjs').href);db=api.initDatabase(profile+'/brain.sqlite');worker=api.WorkerManager.getInstance();await worker.init(db,{dbPath:profile+'/brain.sqlite',modelsDir:process.env.GHOSTBRAIN_MODELS_DIR,forceGpu:false});watcher=new api.FolderWatcherManager(db);
 win=new BrowserWindow({width:1280,height:800,show:true,title:'GhostBrain Phase 3 isolated QA',webPreferences:{preload:qa+'/desktop-out/preload/index.cjs',sandbox:false,contextIsolation:true,nodeIntegration:false}});api.registerIpcHandlers(win,watcher);await win.loadFile(qa+'/desktop-out/renderer/index.html');win.focus();win.webContents.debugger.attach('1.3');
 const vault=profile+'/vault';fs.mkdirSync(vault);fs.writeFileSync(vault+'/calibration.md','# Telescope calibration\nThe telescope calibration interval is seventeen days.\n');
 await run(`window.ghostbrain.addFolder(${JSON.stringify(vault)})`);await finishSetup();await until(()=>run(`!document.querySelector('.gb-onboarding')&&document.querySelector('.gb-assistant-header').textContent.includes('Search only')`));
 await test('real_bridge_no_node',async()=>assert(await run(`typeof window.ghostbrain.ask==='function'&&typeof window.require==='undefined'&&typeof window.process==='undefined'`),'Bridge/security globals'));

 await click('[data-destination=settings]');
 for(const mode of ['Dark','Light']){
  await run(`[...document.querySelectorAll('.gb-settings-nav button')].find(b=>b.textContent.trim()==='Appearance').click()`);await wait(100);
  await run(`[...document.querySelectorAll('.gb-settings button')].find(b=>b.textContent.trim()===${JSON.stringify(mode)}).click()`);await wait(100);
  win.setContentSize(800,720);win.webContents.setZoomFactor(1.25);
  for(const label of ['General','Appearance','AI & Performance','Knowledge & Indexing','Devices & Connections','Privacy & Security','Advanced']){
   await run(`[...document.querySelectorAll('.gb-settings-nav button')].find(b=>b.textContent.trim()===${JSON.stringify(label)}).click()`);await wait(100);
   await test(`${mode}_settings_zoom125_${label}`,async()=>assert(await run(`document.querySelector('.gb-settings').scrollWidth<=innerWidth&&document.querySelector('.gb-settings-content').scrollWidth<=document.querySelector('.gb-settings-content').clientWidth`),'Settings overflow at 125%'));
   await shot(`${mode}-zoom125-${label.replaceAll(/[^a-z]/gi,'-')}`);
  }
  win.webContents.setZoomFactor(1);
 }
 await run(`[...document.querySelectorAll('.gb-settings button')].find(b=>b.textContent.trim()==='Back to workspace').click()`);await wait(100);win.setContentSize(1280,800);await click('[title="Dark Mode"]');

 await test('empty_input_disabled',async()=>assert(await run(`document.querySelector('.gb-composer button[type=submit]').disabled`),'Empty input enabled'));
 await shot('welcome-dark');
 await test('keyboard_multiline_and_real_search_stream',async()=>{
  await input('telescope');await enter(true);assert(await run(`document.querySelector('[aria-label="Ask GhostBrain"]').value.includes(String.fromCharCode(10))`),'Shift Enter did not add line');assert(db.prepare('SELECT COUNT(*) n FROM chat_messages').get().n===0,'Shift Enter submitted');
  await input('calibration interval');await enter();
  await until(()=>run(`!!document.querySelector('.gb-citations button')&&!document.querySelector('.gb-composer button').hasAttribute('aria-busy')`));
  assert(await run(`document.querySelector('.gb-message-content').textContent.includes('seventeen days')`),'Real indexed excerpt absent');
  assert(await run(`document.querySelector('.gb-search-disclosure').textContent.includes('not an AI-generated answer')`),'Search incorrectly labelled');
  assert(await run(`!document.querySelector('.gb-message-content').textContent.includes('<!-- FILE:')&&!document.querySelector('.gb-message-content').textContent.includes(${JSON.stringify(profile.replaceAll('/','\\'))})`),'Raw file wrapper/path visible');
  assert(db.prepare('SELECT COUNT(*) n FROM chat_messages').get().n===2,'Chat rows not persisted');return {rows:2,sourceBytes:fs.statSync(vault+'/calibration.md').size};
 });
 await test('real_citation_preview_and_focus_return',async()=>{await click('.gb-citations button');await until(()=>run(`document.querySelector('#context-panel pre')?.textContent.includes('seventeen days')`));assert(await run(`document.activeElement.getAttribute('aria-label')==='Close context panel'`),'Preview focus missing');await shot('citation-dark');await key('Escape');assert(await run(`!document.querySelector('#context-panel')&&document.activeElement.closest('.gb-citations')!==null`),'Focus return failed');});
 await test('source_clears_on_devices_and_settings',async()=>{
  await click('.gb-citations button');await click('[data-destination=devices]');assert(await run(`!document.querySelector('#context-panel')`),'Preview on Devices');await click('[data-destination=assistant]');assert(await run(`!document.querySelector('#context-panel')`),'Stale preview reopened');
  await click('.gb-citations button');await click('[data-destination=settings]');assert(await run(`!document.querySelector('#context-panel')`),'Preview on Settings');await key('Escape');
 });
 await test('source_missing_and_authorization_real_io',async()=>{
  fs.unlinkSync(vault+'/calibration.md');await click('.gb-citations button');await until(()=>run(`!!document.querySelector('#context-panel [role=alert]')`));
  const text=await run(`document.querySelector('#context-panel').textContent`);assert(text.includes('Source unavailable')&&!text.includes('Error:')&&!text.includes('rag:read-file')&&!text.includes(profile),'Raw exception leaked');await shot('source-unavailable');await key('Escape');
  const outside=profile+'/outside.txt';fs.writeFileSync(outside,'OUTSIDE_TEST_SOURCE');const denied=await run(`window.ghostbrain.readRagFile(${JSON.stringify(outside)}).then(()=>false,()=>true)`);assert(denied,'Unauthorized direct file read allowed');return {originalOutsideUnchanged:fs.readFileSync(outside,'utf8')==='OUTSIDE_TEST_SOURCE'};
 });
 await test('history_survives_renderer_reload',async()=>{await win.reload();await until(()=>run(`document.querySelectorAll('.gb-message').length===2`));assert(await run(`!!document.querySelector('.gb-search-disclosure')`),'Reload lost search-only label');});
 await test('sidebar_keyboard_and_input_shortcut_guard',async()=>{await run(`document.querySelector('[data-destination=assistant]').focus()`);await key('B',['control']);const collapsed=await run(`document.querySelector('.gb-sidebar').dataset.collapsed`);await input('test');await key('B',['control']);assert(await run(`document.querySelector('.gb-sidebar').dataset.collapsed===${JSON.stringify(collapsed)}`),'Ctrl B intercepted composer');await run(`document.querySelector('[data-destination=assistant]').focus()`);await key('Down');assert(await run(`document.activeElement.dataset.destination==='knowledge'`),'Arrow navigation failed');});
 for(const theme of ['dark','light']){
  await click('[title="'+(theme==='dark'?'Dark Mode':'Light Mode')+'"]');
  for(const [width,height] of [[800,720],[1280,720],[1366,768],[1920,1080]]){
   win.setContentSize(width,height);await wait(250);
   await test(theme+'_'+width+'_layout',async()=>{const result=await run(`(()=>{const composer=document.querySelector('.gb-composer').getBoundingClientRect(),stream=document.querySelector('.gb-conversation').getBoundingClientRect(),main=document.querySelector('.gb-assistant').getBoundingClientRect();return {width:innerWidth,overflow:document.documentElement.scrollWidth>innerWidth,composerBottom:composer.bottom,streamBottom:stream.bottom,composerTop:composer.top,mainBottom:main.bottom}})()`);assert(!result.overflow&&result.streamBottom<=result.composerTop&&result.composerBottom<=result.mainBottom,'Overflow/overlap '+JSON.stringify(result));return result});
   await shot(theme+'-'+width);
  }
  win.setContentSize(800,720);win.webContents.setZoomFactor(1.25);await wait(200);await test(theme+'_zoom125',async()=>assert(await run(`document.documentElement.scrollWidth<=innerWidth`),'Zoom overflow'));await shot(theme+'-800-zoom125');win.webContents.setZoomFactor(1);
 }
 await test('real_empty_index_response',async()=>{await run(`document.querySelector('[aria-label="Ask GhostBrain"]').focus()`);await key('A',['control']);await input('zzzznonexistentidentifier');await enter();await until(()=>run(`document.querySelectorAll('.gb-message').length>=4&&!document.querySelector('.gb-composer button').hasAttribute('aria-busy')`));assert(await run(`document.querySelectorAll('.gb-message-content')[1].textContent.includes('No indexed document chunks matched')`),'No-match state absent')});
 await test('clear_requires_confirmation_and_preserves_files',async()=>{
  await run(`[...document.querySelectorAll('button')].find(b=>b.textContent==='Clear conversation').click()`);assert(db.prepare('SELECT COUNT(*) n FROM chat_messages').get().n>0,'Cleared before confirmation');await run(`[...document.querySelectorAll('button')].find(b=>b.textContent==='Keep conversation').click()`);assert(db.prepare('SELECT COUNT(*) n FROM chat_messages').get().n>0,'Cancel cleared history');
  await run(`[...document.querySelectorAll('button')].find(b=>b.textContent==='Clear conversation').click()`);await run(`[...document.querySelectorAll('button')].find(b=>b.textContent==='Clear saved conversation').click()`);await until(()=>run(`document.querySelectorAll('.gb-message').length===0`));assert(db.prepare('SELECT COUNT(*) n FROM chat_messages WHERE is_archived=0').get().n===0,'History not archived');assert(fs.readFileSync(profile+'/outside.txt','utf8')==='OUTSIDE_TEST_SOURCE','Original file changed');
 });
 await test('native_window_controls',async()=>{await click('[title=Minimize]');assert(win.isMinimized(),'Not minimized');win.restore();win.focus();await click('[title="Maximize Window"]');await until(()=>Promise.resolve(win.isMaximized()));await click('[title="Restore Window"]');await until(()=>Promise.resolve(!win.isMaximized()));await click('[title="Close Window"]');assert(!win.isVisible(),'Close did not preserve existing hide behavior')});
}catch(error){checks.push({name:'harness',status:'FAIL',error:error.stack})}finally{await watcher?.stopAll();await worker?.terminate();api?.closeDatabase();win?.destroy();fs.writeFileSync(out+'/logs/assistant-checks.json',JSON.stringify(checks,null,2));console.log(JSON.stringify(checks,null,2));app.exit(checks.some(c=>c.status==='FAIL')?1:0)}});


