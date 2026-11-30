# Human-owned end-to-end test

`test/installed-hook.e2e.ts` is a human-owned acceptance test. Agents may run
it through `scripts/run-e2e.sh`, but must not edit, delete, rename, or
regenerate it. The hash manifest is checked before and after every run; a
human must review and update it when an intentional test change is made.
