$ErrorActionPreference='Stop'
$project='D:/My Projects/GhostBrain'
$qa=Join-Path (Get-Location) 'work/ux-v2-phase07'
$logs=Join-Path (Get-Location) 'outputs/ux-v2-phase07/logs'
$results=@()
$env:NODE_OPTIONS='--max-old-space-size=192 --max-semi-space-size=4'
& pnpm.cmd --dir $project -r typecheck *> "$logs/typecheck.txt"
$results+=@{name='typecheck';exit=$LASTEXITCODE}
& pnpm.cmd --dir $project --filter '@ghostbrain/web' exec vite build --outDir "$qa/web-out" *> "$logs/web-build.txt"
$results+=@{name='web-build';exit=$LASTEXITCODE}
& pnpm.cmd --dir $project --filter '@ghostbrain/desktop' exec electron-vite build --outDir "$qa/desktop-out" *> "$logs/desktop-build.txt"
$results+=@{name='desktop-build';exit=$LASTEXITCODE}
& node "$qa/build-qa.mjs" *> "$logs/harness-build.txt"
$results+=@{name='harness-build';exit=$LASTEXITCODE}
if(@($results|Where-Object exit -ne 0).Count){$results|ConvertTo-Json|Set-Content "$logs/commands.json";exit 1}
foreach($test in @(@('assistant','verify-assistant.cjs',''),@('management','verify-management.cjs',''),@('seed','verify-settings.cjs','seed'),@('resume','verify-settings.cjs','resume'),@('complete','verify-settings.cjs','complete'),@('web','verify-web.cjs',''))){
 $env:GB_QA_STAGE=$test[2]
 $process=Start-Process -FilePath "$project/apps/desktop/node_modules/electron/dist/electron.exe" -ArgumentList ('"'+$qa+'/'+$test[1]+'"') -WindowStyle Hidden -RedirectStandardOutput "$logs/$($test[0])-stdout.txt" -RedirectStandardError "$logs/$($test[0])-stderr.txt" -PassThru
 $process.WaitForExit()
 $results+=@{name=$test[0];exit=$process.ExitCode}
 $results|ConvertTo-Json|Set-Content "$logs/commands.json"
 Write-Output "$($test[0]): $($process.ExitCode)"
}
$results|ConvertTo-Json|Set-Content "$logs/commands.json"
