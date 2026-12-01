# Retrieval eval

Ask noor's `search_saves` tool (Postgres full-text search, `ts_rank_cd`) · 40 saves · 30 queries · top 5 · run 2026-12-01

| Query kind | Queries | Recall@5 | MRR |
|---|---|---|---|
| exact | 10 | 100% | 1.00 |
| spoken | 6 | 100% | 1.00 |
| synonym | 8 | 15% | 0.25 |
| typo | 6 | 17% | 0.17 |
| **All** | 30 | 61% | 0.63 |

Recall@5: the share of the right saves that came back in the top 5. MRR: 1 divided by the rank of the first right save, averaged (1.00 means it was always first).

## Misses

| Query | Kind | Should find | Top 5 returned |
|---|---|---|---|
| `job` | synonym | lloyds, andela | coldemail |
| `leg workout` | synonym | wallsits, squats | wallsits |
| `restaurant` | synonym | kalakuta, suya | nothing |
| `study abroad funding` | synonym | chevening, daad, mastercard | chevening, daad, lloyds, spaced |
| `foreign currency` | synonym | dollaraccount | nothing |
| `stress relief` | synonym | meditation | nothing |
| `nigeria national team` | synonym | superagles | dollaraccount, cbn |
| `budget` | synonym | savings | nothing |
| `chevning` | typo | chevening | nothing |
| `kalakutta` | typo | kalakuta | nothing |
| `pasport` | typo | passport | nothing |
| `apprentiship` | typo | lloyds | nothing |
| `jolof` | typo | jollof | nothing |
