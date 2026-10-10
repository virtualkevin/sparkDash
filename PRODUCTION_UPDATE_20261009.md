# SparkDash production refresh — October 9, 2026 (Pacific)

Baseline: MiaAI `main`, `fab8dad` (package version 2.0.0).
Fork: virtualkevin/sparkDash, local `production` rebased onto updated local
`main`. No remote push performed. Old production stack retained at
`backup/production-before-rebase-20261009` (0a31d3b).

## Integration

- Dropped the six duplicate PR #111 commits, now upstream via PR #123.
- Kept electricity/input/cached-input/output prices and matched API savings.
- Adapted Overview, Settings and the new Fleet Energy page. One price fieldset,
  `M / kWh` output efficiency, two-decimal money, 24h/31d matched cost windows.
- Preserved upstream multi-endpoint energy/token views; priced accounting remains
  conservative: exactly one observed head endpoint and complete fleet power.
- Kept `prompt_tokens_cached_total` as vLLM's preferred billing counter.
- SQLite schema 3 stores hourly token buckets incrementally for the new history
  page. Daily/lifetime totals remain, plus reset/clear persistence and safe energy
  scope archival without renaming a live database shared with the token ledger.
- Node 22 SQLite WAL/FULL, 30-second dirty commits retained. New GPU/event and
  other upstream histories keep upstream storage; this does not claim every
  upstream JSON store was converted to SQLite.

## Validation

- Typecheck and frontend build pass; expected large-bundle warning remains.
- 452 frontend tests / 61 files pass, including saved-price savings on the new
  Energy page and two-decimal formatting.
- Slim Node test runtime: 669/670 server tests pass. One launcher HTTP integration
  failure. Real production runtime: 668/670, additionally a launcher exit-marker
  test failure. The launcher API test also fails on an untouched `fab8dad`
  worktree; upstream launcher unit tests exhibit further timeout/process-lifecycle
  failures in the same container test environment. Their exact failure modes
  vary. Launcher functionality is not certified by this update, and no live model
  launch/shutdown was exercised. No assertion was weakened or test skipped.
- Pricing, cached-usage accounting, migration, incremental writes, hourly
  persistence, reset/reopen and transactional/crash tests all pass.
- Isolated image smoke: health, energy and token-history APIs pass.
- Live: four online Sparks, four fresh power readings, REST and WebSocket snapshot
  delivery working. Saved USD rates unchanged: electricity0.44/kWh, input0.15/M,
  cached0.016/M, output0.47/M. SQLite schema3/quick_check OK; savedAt advances
  across successive dirty commits. Existing history loaded without deletion.
  Hourly token history starts with new observations; no historical hours guessed.

## Cutover and rollback

Only `sparkDash` was restarted, using `compose.production.yaml`; port5555,
non-root UID1000, capability drop, SSH collection and persistent config mount
unchanged. Latest source is built locally, not fetched by uvx at runtime.

Old image: `sparkdash-production:before-upstream-20261009`.
New image tag: `sparkdash-production:production` (also
`sparkdash-production:upstream-fab8dad-candidate`).
Full stopped-dashboard backup (private, mode0600):
`/home/nvidia/Documents/inference/archive/sparkdash/upstream-20261009/config.tar.gz`.

Do not point the old v2 SQLite reader at the upgraded v3 database. Rollback needs
the old image and corresponding complete config backup; take another backup of
current data first. Restoring the pre-cutover data loses subsequent samples.

Inference was not started/restarted. Spark1's GLM container was already stopped
since October9 08:26UTC, before this update; WebUI's start time was unchanged.
Dashboard accordingly reports no available LLM endpoint. Token collection resumes
when inference is started separately. Existing tokenless LAN dashboard access is
unchanged; upstream now explicitly warns that anyone who can reach it can use its
management actions. It must not be exposed to untrusted networks.
