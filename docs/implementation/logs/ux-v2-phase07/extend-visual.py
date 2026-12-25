from pathlib import Path
import shutil
qa=Path('work/ux-v2-phase07');logs=Path('outputs/ux-v2-phase07/logs')
archive=logs/'attempt-2';archive.mkdir(exist_ok=True)
for n in ['assistant-checks.json','assistant-stdout.txt','assistant-stderr.txt']:
 shutil.copy2(logs/n,archive/n)
p=qa/'verify-assistant.cjs';s=p.read_text();s=s.replace('win.setSize(width,height)','win.setContentSize(width,height)').replace('win.setSize(800,720)','win.setContentSize(800,720)')
addition="""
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
"""
s=s.replace(" await test('empty_input_disabled'",addition+"\n await test('empty_input_disabled'",1)
p.write_text(s,encoding='utf-8')
