from pathlib import Path
import shutil
qa=Path('work/ux-v2-phase07')
logs=Path('outputs/ux-v2-phase07/logs')
archive=logs/'attempt-1';archive.mkdir(exist_ok=True)
for name in ['assistant-checks.json','assistant-stdout.txt','assistant-stderr.txt','management-checks.json','management-stdout.txt','management-stderr.txt']:
    if (logs/name).exists():shutil.copy2(logs/name,archive/name)
helper="""
async function finishSetup(){
 for(let step=0;step<5;step++){
  if(!await run(`!!document.querySelector('.gb-setup-dialog[open]')`))return;
  await until(()=>run(`!![...document.querySelectorAll('.gb-setup-dialog[open] button')].find(b=>['Get started','Continue','Open GhostBrain'].includes(b.textContent.trim())&&!b.disabled)`));
  await run(`[...document.querySelectorAll('.gb-setup-dialog[open] button')].find(b=>['Get started','Continue','Open GhostBrain'].includes(b.textContent.trim())&&!b.disabled).click()`);
  await wait(350);
 }
 await until(()=>run(`!document.querySelector('.gb-setup-dialog[open]')`));
}
"""
for name in ['verify-assistant.cjs','verify-management.cjs']:
 p=qa/name;s=p.read_text(encoding='utf-8-sig');s=s.replace('app.whenReady().then(',helper+'\napp.whenReady().then(',1)
 s=s.replace('await until(()=>run(`!document.querySelector(\'.gb-onboarding\')','await finishSetup();await until(()=>run(`!document.querySelector(\'.gb-onboarding\')',1)
 p.write_text(s,encoding='utf-8')
