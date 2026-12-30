# Local acceptance evidence

The isolated worktree started at `5a4aeb3`. The harness created an empty PostgreSQL 17 database on a private Unix socket, installed the baseline schema and applied the new SQL migration. It used signed local sessions, disposable users and the actual route handlers. Synthetic provider and metadata responses stayed inside the test process. Chrome used Playwright request interception to pass browser requests to those handlers. This tests the client and server together without deploying the premium UI or contacting hosted services.

| Journey | Status | Observed result |
| --- | --- | --- |
| A · Dallas to Japan | Implemented and demonstrated | A saved Tokyo itinerary for four produced USD 5,730 against USD 6,500. The question contained no prices or party details. |
| B · Portugal | Implemented and demonstrated | Four days, USD 5,730 against USD 2,000. The saved answer retained the USD 3,730 overrun and suggested comparing an unpaid category. |
| C · Lisbon and Porto | Implemented and demonstrated | Day numbers reopened as Lisbon 1–2 and Porto 3–4. Maya returned the saved day-three 06:00–08:30 train. This was a seeded transport record. Availability was unverified. |
| D · Rain at 14:00 | Implemented and demonstrated | 16:00 minus 25 minutes of travel and 15 minutes of buffer gave 15:20. The 14:15 indoor activity fit for 45 minutes. The 90-minute and unaffordable choices were rejected. At 15:30 the route reported a conflict. The saved estimate moved from USD 5,730 to USD 5,720. Undo restored the garden. |
| E · Paid obligations | Implemented and demonstrated | USD 400 lodging and USD 100 activity payments counted once. Remaining cost was USD 5,230. The paid stop could not be removed. A mismatched payment put the comparison on hold. A separate budget revision missing earlier evidence blocked changes. |
| F · Screenshot to saved trip | Implemented but provider activation required for live use | Chrome submitted and removed a camera preview, submitted a synthetic screenshot, corrected Porto to Lisbon, entered four travelers and USD 2,000, saved four days, reopened and asked Maya. The original and private OCR stayed out of the response and browser storage. Manual city entry also generated and reopened a trip. A public social link used local metadata and recognition fixtures. |
| G · Privacy | Implemented and demonstrated | A second session could not open, discuss, preview, apply or undo the first account’s changes. Public sharing omitted private notes, preferences, payments and evidence. Unconsented questions made zero provider requests. |
| H · Provider unavailable | Implemented and demonstrated | Provider-off mode kept the USD 3,730 comparison. General conversation, image recognition and generation returned unavailable. Unsupported weather was explicitly unknown. Monthly Maya limits and Nepal restrictions held. |
| I · Interruptions | Implemented and demonstrated | Concurrent approvals saved one revision. A browser lost the response, retried and reopened the same result. An injected database failure preserved the previous head and history. Canceled, altered, stale and expired requests could not commit. Repeated Undo preserved two credits. Losing membership after preview returned 403 without using a credit. |
| J · Time zones and flights | Implemented and demonstrated | At 15:15 UTC on January 7 the Japan schedule showed January 8 while Lisbon was before departure. Unknown zones and the Lisbon daylight-saving transition withheld exact timing. Incomplete flights retained warnings. |

Ten explicit disruption triggers were exercised. A 25-minute delay moved the optional stop to 14:25–15:10, while an 85-minute delay conflicted. No test rescheduled a real booking. The server needs verified evidence before it can suggest a replacement or report a leave-by time.

## Reproduction

With dependencies installed and Prisma generated, point `FIXTURES` at the isolated package directory containing pg 8, @prisma/adapter-pg 7.6.0, tsx, esbuild and Playwright. Set `PG_BIN` to the local PostgreSQL 17 binary directory and use Chrome. The harness initializes and removes its own temporary cluster.

```sh
env -i HOME="$HOME" PATH="$PATH" CHECKPOINT_DISABLE=1 FIXTURES="$FIXTURES" PG_BIN="$PG_BIN" sh tests/companion/run.sh --browser
```

The private release-candidate tests for decision, commerce and Nepal were run against this worktree with Node’s test runner. All 28 passed. Targeted ESLint and the provider-off local production build passed, with 197 static pages generated. The local pg adapter emitted a deprecation warning about overlapping client queries during concurrency testing. No assertion was skipped. No production migration, live account, customer traffic or paid provider was used.
