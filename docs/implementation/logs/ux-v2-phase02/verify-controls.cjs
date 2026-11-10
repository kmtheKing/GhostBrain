const {app,BrowserWindow,session}=require('electron');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const work=__dirname,base=path.resolve(work,'../..'),outputs=path.join(base,'outputs/ux-v2-phase02/screenshots');
app.setPath('userData',path.join(work,'ui-test-profile'));
const results=[],servers=[];let window;
const check=(name,value,detail)=>{results.push({name,pass:!!value,detail});if(!value)throw new Error(name+' failed: '+JSON.stringify(detail))};
async function serve(dir){const server=http.createServer((req,res)=>{const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);const target=path.resolve(dir,'.'+(pathname==='/'?'/index.html':pathname));if(!target.startsWith(path.resolve(dir)+path.sep)){res.writeHead(403).end();return}try{const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg'}[path.extname(target)]||'application/octet-stream';res.setHeader('Content-Type',mime);res.end(fs.readFileSync(target))}catch{res.writeHead(404).end()}});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));servers.push(server);return 'http://127.0.0.1:'+server.address().port}
const run=code=>window.webContents.executeJavaScript(code,true);
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function click(text){await run(`Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim()===${JSON.stringify(text)})?.click()`);await delay(100)}
async function key(name,modifiers=[]){window.webContents.sendInputEvent({type:'keyDown',keyCode:name,modifiers});window.webContents.sendInputEvent({type:'keyUp',keyCode:name,modifiers});await delay(60)}
async function screenshot(name){await delay(200);fs.writeFileSync(path.join(outputs,name+'.png'),(await window.webContents.capturePage()).toPNG())}
async function load(url){await window.loadURL(url);window.show();window.focus();await delay(350)}
app.whenReady().then(async()=>{try{
 session.defaultSession.webRequest.onBeforeRequest((details,callback)=>callback({cancel:!details.url.startsWith('http://127.0.0.1:')&&!details.url.startsWith('devtools:')}));
 window=new BrowserWindow({width:1280,height:1080,show:true,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false}});
 const before=await serve('D:/GhostBrain-Independent-Audit-20261026/web-final'),after=await serve(path.join(work,'web-dist'));
 await load(before+'/design-system.html');await screenshot('before-dark');await click('Light theme');await screenshot('before-light');
 await load(after+'/design-system.html');
 check('browser_has_no_node',await run(`typeof window.require==='undefined'&&typeof window.process==='undefined'`));
 const logos=await run(`Array.from(document.querySelectorAll('.gb-brand img')).map(i=>({natural:[i.naturalWidth,i.naturalHeight],rendered:[i.getBoundingClientRect().width,i.getBoundingClientRect().height]}))`);
 check('official_logo_ratios',logos.every(i=>i.natural[0]>0&&Math.abs(i.natural[0]/i.natural[1]-i.rendered[0]/i.rendered[1])<0.02),logos);
 await screenshot('02-components-dark');
 const contrast=async()=>run(`(()=>{const css=getComputedStyle(document.documentElement);const lum=hex=>{let h=hex.trim().slice(1);if(h.length===3)h=h.split('').map(c=>c+c).join('');const a=h.match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*a[0]+.7152*a[1]+.0722*a[2]};const ratio=(a,b)=>{const x=lum(css.getPropertyValue(a)),y=lum(css.getPropertyValue(b));return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};return Object.fromEntries([['text','--gb-text','--gb-surface'],['muted','--gb-muted','--gb-surface'],['actionText','--gb-on-action','--gb-action'],['success','--gb-success','--gb-surface'],['warning','--gb-warning','--gb-surface'],['error','--gb-error','--gb-surface'],['focus','--gb-action','--gb-surface'],['border','--gb-border','--gb-surface']].map(([n,a,b])=>[n,ratio(a,b)]))})()`);
 let ratios=await contrast();check('dark_contrast',Object.entries(ratios).every(([k,v])=>v>=(k==='border'||k==='focus'?3:4.5)),ratios);
 await click('Light theme');await screenshot('02-components-light');ratios=await contrast();check('light_contrast',Object.entries(ratios).every(([k,v])=>v>=(k==='border'||k==='focus'?3:4.5)),ratios);
 for (const theme of ['light','dark']) {
 await run(`document.documentElement.dataset.theme='${theme}'`);
 await run(`document.querySelector('[role="switch"]').focus()`);await key('Tab');
 const focusState=await run(`({html:document.activeElement.outerHTML,style:getComputedStyle(document.activeElement).outlineStyle,width:getComputedStyle(document.activeElement).outlineWidth,visible:document.activeElement.matches(':focus-visible')})`);
 check(theme+'_keyboard_focus_ring',focusState.style==='solid'&&focusState.visible&&parseFloat(focusState.width)>=2,focusState);
 await run(`Array.from(document.querySelectorAll('button')).find(b=>b.textContent==='Open dialog').focus()`);await key('Space');
 check(theme+'_dialog_opens_keyboard',await run(`!!document.querySelector('dialog:modal')`));
 for(let i=0;i<8;i++)await key('Tab');
 check(theme+'_dialog_tab_contained',await run(`document.querySelector('dialog[open]').contains(document.activeElement)`));
 await key('Tab',['shift']);check(theme+'_dialog_reverse_tab_contained',await run(`document.querySelector('dialog[open]').contains(document.activeElement)`));
 await key('Escape');check(theme+'_dialog_restores_focus',await run(`document.activeElement.textContent==='Open dialog'`));
 }
 await run(`document.documentElement.dataset.theme='light'`);
 check('controls_44px',await run(`Array.from(document.querySelectorAll('.gb-button,.gb-input:not(textarea),.gb-tab,.gb-switch')).filter(e=>e.getBoundingClientRect().height>0).every(e=>e.getBoundingClientRect().height>=44)`));

 check('disabled_and_loading',await run(`Array.from(document.querySelectorAll('button')).filter(b=>b.disabled).length>=3&&!!document.querySelector('button[aria-busy="true"]:disabled')`));
 check('field_labels_and_error',await run(`Array.from(document.querySelectorAll('input:not([type="checkbox"]),textarea,select')).every(e=>!!document.querySelector('label[for="'+e.id+'"]'))&&!!document.querySelector('[aria-invalid="true"][aria-describedby]')`));
 await run(`document.querySelector('[role="switch"]').focus()`);const state=await run(`document.querySelector('[role="switch"]').checked`);await key('Space');check('switch_keyboard',await run(`document.querySelector('[role="switch"]').checked!==${state}`));
 await run(`document.querySelector('[role="tab"]').focus()`);await key('Right');check('tabs_keyboard',await run(`document.activeElement.textContent==='Details'&&document.activeElement.getAttribute('aria-selected')==='true'`));await key('End');check('tabs_skip_disabled',await run(`document.activeElement.textContent==='Details'`));
 await click('Options ▾');check('menu_initial_focus',await run(`document.activeElement.getAttribute('role')==='menuitem'`));await key('Escape');check('menu_escape_restore',await run(`!document.querySelector('[role="menu"]')&&document.activeElement.getAttribute('aria-haspopup')==='menu'`));
 await run(`document.querySelector('[aria-label="Help"]').focus()`);await delay(300);results.push({name:'tooltip_debug',pass:true,detail:await run(`({active:document.activeElement.outerHTML,wrapper:document.querySelector('.gb-tooltip-wrap').outerHTML})`)});check('tooltip_keyboard',await run(`!!document.querySelector('[role="tooltip"]')`));await key('Escape');check('tooltip_escape',await run(`!document.querySelector('[role="tooltip"]')`));
 await click('Open dialog');check('dialog_modal',await run(`document.querySelector('dialog:modal')!==null&&document.querySelector('dialog[open]').contains(document.activeElement)`));
 for(let i=0;i<7;i++)await key('Tab');check('dialog_focus_trap',await run(`document.querySelector('dialog[open]').contains(document.activeElement)`));await key('Escape');check('dialog_escape',await run(`!document.querySelector('dialog[open]')`));
 await click('Open drawer');check('drawer_modal',await run(`!!document.querySelector('dialog[data-drawer="true"]:modal')`));await screenshot('02-drawer-light');await key('Escape');
 await click('Primary action');check('toast',await run(`!!document.querySelector('.gb-toast[role="status"]')`));await run(`document.querySelector('[aria-label="Dismiss notification"]').click()`);check('toast_dismiss',await run(`!document.querySelector('.gb-toast')`));
 await run(`document.querySelector('[aria-label="Help"]').focus()`);check('focus_visible',await run(`getComputedStyle(document.activeElement).outlineStyle!=='none'`));await screenshot('02-keyboard-focus');
 for(const theme of ['dark','light']) {
 await run(`document.documentElement.dataset.theme='${theme}'`);
 for(const width of [320,390,800,1280]) {
 window.setSize(width,900);await delay(150);
 check(theme+'_'+width+'_no_overflow',await run(`document.documentElement.scrollWidth<=window.innerWidth`));
 if(width===390)await screenshot('02-components-'+theme+'-390');
 }
 window.webContents.setZoomFactor(1.25);await delay(150);
 check(theme+'_125percent_no_overflow',await run(`document.documentElement.scrollWidth<=window.innerWidth`));
 await screenshot('02-components-'+theme+'-125percent');window.webContents.setZoomFactor(1);
 }
 window.webContents.debugger.attach('1.3');await window.webContents.debugger.sendCommand('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 check('reduced_motion',await run(`getComputedStyle(document.querySelector('.gb-button')).transitionDuration==='0s'`));
 window.webContents.debugger.detach();
 }catch(error){results.push({name:'failure',pass:false,error:error.stack})}finally{fs.writeFileSync(path.join(outputs,'../logs/component-checks.json'),JSON.stringify(results,null,2));for(const server of servers)server.close();app.exit(results.some(r=>!r.pass)?1:0)}});


