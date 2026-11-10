# GhostBrain 2.0 regression report

Date: 2026-10-26 (Asia/Calcutta). Branch: `feat/ghostbrain-2-design-baseline`. Commit: `49c8f1eb22027bf4a7ba23389b2813e1632da29b` plus the recorded dirty working tree. This audit certifies only the inspected snapshot, not that commit alone.

## Baseline comparison

Task00 recorded the same commit with only pre-existing main storage-copy removal, rag-worker file-skip work and supplied mockup dirty. Current tree additionally contains stage01–10 uncommitted renderer/web additions. Baseline tests: five package typechecks,14 files/70 tests, web1940 modules,desktop1939 renderer modules. Fresh audit: all typechecks and same70 tests pass; web1949 and desktop1951 modules build. These counts prove build compatibility, not runtime safety or speed.

Task00 did not execute live GUI/model/relay workflows and recorded no startup/performance measurements. It explicitly documented plaintext sync, hash embeddings, unkeyed SQLite, licensing/packaging/LAN gaps and mocked network coverage. Those failures remain; evidence cannot honestly label them new redesign regressions. No historical executable baseline or production data migration comparison was run.

## Actual subsystem outcomes

| Subsystem | Current evidence | Regression conclusion |
|---|---|---|
| Electron main/preload/renderer | isolated real named bridge and no renderer Node pass | Boundary largely preserved; production bootstrap and sandbox strengthening not verified |
| Model/inference | no-model worker boots; prior actual load failure inspected | Successful LLM operation NOT VERIFIED; resource failure not proven UI regression |
| Ingestion/watcher | physical Markdown and code index; actual update/add/delete pass | Operational subset works; hardlink confidentiality FAIL |
| Embeddings/FTS/hybrid | vectors/FTS persisted and queries return real fixtures | Hash projection operates; learned semantic claim FAIL; metadata mismatch |
| Citation | actual authorized preview and missing-file error pass | Narrow path operational; line/page targeting incomplete |
| Persistence | chat save/reload/reopen; integrity_check=ok | Fresh isolated data preserved; user pre-existing data not inspected |
| SQLCipher | plaintext header; no key config | Requirement FAIL, already missing at Task00 |
| Authorization | native expiry/replay/revoke/reconnect pass; browser fresh pair fails | Native subset operational; actual mobile interoperability FAIL |
| Relay | encrypted query passes; plaintext initial sync captured | Confidentiality FAIL; production relay unavailable to test |
| LAN | implementation not located | FAIL specified feature, not newly proven regression |
| Licensing | hardcoded active PERSONAL | FAIL, already known baseline gap |
| Settings | theme survives reload; no full process restart | PARTIAL, broader original settings not compared |

## Performance facts

Fresh isolated worker boot126ms; renderer bridge observation432ms. Main RSS125MiB; process working sets in JSON: Browser127524KiB, GPU277204KiB, Utility70376KiB, Tab193200KiB. CPU point samples0%; this is an idle snapshot, not zero CPU cost. Browser/GPU memory shared pages may overlap; summing is not exact unique RAM. No comparison/performance improvement claimed.

Web chunks: main90844 bytes/gzip22176; shared224735/gzip69934; gallery11085/gzip3633. Official imported logo+lockup ~1.08MB. No physical network page-load/Lighthouse benchmark. Duplicate App/Assistant telemetry polling every3s is evident in source. Large list/long chat/scaling stress and sustained CPU/inference memory remain unverified.

## Source preservation

`source-before.json` and `source-after.json` record SHA-256 of app/package/assets files enumerated before checks; comparison summary in `source-preservation.json`. App source is not repaired, refactored, committed or published. Build outputs and test profiles are outside production dirs. Only docs/audit documentation/evidence is added to repository. Project hub is not edited because this audit explicitly authorizes docs/audit only. Existing dirty changes are retained in git-status-initial/prepublication logs.
