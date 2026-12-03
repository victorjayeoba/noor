# Reading eval

Model `gemini-2.5-flash-lite` · 19 of 30 cases · run 2026-12-03 · "today" fixed at 2026-12-01 in Africa/Lagos

> **Partial run.** The provider's daily quota ran out at `habit`. Run again later: finished cases are cached and skipped.

| Metric | Count | Rate |
|---|---|---|
| Cases passed (door and date both right) | 17/19 | 89% |
| Door accuracy (cases with one right door) | 12/12 | 100% |
| Stated deadlines found, right day | 10/10 | 100% |
| **Invented deadlines** (after the trust rules) | 2/8 | 25% |
| Dates the model proposed where none was stated (before the rules) | 5/8 | 63% |
| Failed reads | 0/19 | 0% |

## Misses

| Case | Expected | Got | Model's raw date | Action |
|---|---|---|---|---|
| `come-through` | either · none | do · 2026-12-05 | 2026-12-05 | Go to Glover Court this Saturday |
| `vague-month` | either · none | do · 2027-03-01 | 2027-03-01 | Pick a Google Summer of Code 2027 organization |
