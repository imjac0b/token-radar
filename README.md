# token-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/imjac0b/token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/imjac0b/token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

A token launch radar: it reads a snapshot of the protocol universe (DefiLlama, 758 protocols) and ranks every pre-token protocol by implied value — what its token might be worth at launch, estimated from the snapshot's own figures — with a concrete farm plan for each one.

The model (radar-2) is category-calibrated. Instead of one flat multiple of TVL, it derives each category's median market-cap/TVL multiple from that category's live-token protocols in the same snapshot (lending ≈0.13×, DEXs ≈0.34×, canonical bridges ≈0.75×; categories with fewer than 3 live peers fall back to the global live median), then adjusts for damped 7-day TVL momentum, multi-chain breadth and how long the protocol has run with no token. Nothing is hand-kept: run it on a future snapshot and the multiples, the board and the farm plans all move with the data, so protocols that do not exist yet get priced the day they appear.

The board covers all 40 watchlist protocols plus every other rankable pre-token protocol below the watchlist floor — 226 rows on the sealed snapshot — each with 6 farm steps whose actions, capital and gas costs follow the protocol's category and first chain (an L2 farm reads in cents, mainnet in dollars). The dashboard is a static page with no network calls: the ranked board, search and category filters, a per-protocol detail view showing the model's own arithmetic and farm plan, the calibration table, and the live-token protocols set aside at the market's own values.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <path-to-snapshot.json>
```

Node 22.18 or later, standard library only. This writes `out/board.json` (the ranked board), `out/data.js` (the dashboard's data), `out/dashboard/` and `out/screenshots/` (copied from this repository) and `out/dossier.json`. Open `out/dashboard/index.html` in a browser to use the radar.

---

<sub>Entered on [make.fun](https://make.fun/?ref=imjac0b&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
