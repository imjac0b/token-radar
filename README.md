# token-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/imjac0b/token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/imjac0b/token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

A token launch radar. It reads one sealed snapshot of the protocol universe
(DefiLlama, 758 protocols) and answers two questions for every protocol that
records no token yet:

1. If this protocol launched a token at the value its own figures support,
   what would that token be worth?
2. What should a farmer actually do about it — which action, on which chain,
   at what cost, for how long?

The answers land in a ranked board of 226 protocols, each row carrying a
six-step farm plan, and in a static dashboard that renders the board with a
search box, a category filter, a per-protocol detail view and a live-token
view for the protocols that already trade and are therefore set aside.

## The model in one paragraph

The model is called **radar-2**, and its one idea is that a launch price
should be anchored to what the market already pays for the same kind of
thing. The starter model for this bounty priced every pre-token protocol at
one flat multiple of TVL. The snapshot itself says that is wrong: live-token
lending protocols trade near 0.13× their TVL, DEXs near 0.34×, canonical
bridges near 0.75×. So radar-2 derives each category's multiple from the
snapshot's own live-token protocols — the median market-cap/TVL of that
category — and prices a pre-token protocol at its own category's multiple,
adjusted for momentum, chain breadth and maturity. No multiple is typed into
the code, and no protocol name is special-cased anywhere: feed the program a
future snapshot and the calibration, the board and the farm plans all move
with the data. The full design, with the reasoning behind every factor, is
in [docs/MODEL.md](docs/MODEL.md).

## How a row is priced

For one protocol, the implied value is:

```
implied = round( tvl_usd
                 × category_multiple
                 × growth_multiplier
                 × breadth_multiplier
                 × maturity_multiplier )
```

- **category_multiple** — the median mcap/TVL across the category's
  live-token protocols in the same snapshot, trusted when at least 3 live
  samples back it and clamped to [0.02×, 2.0×]. A category with too few live
  peers falls back to the global live median (0.169× on this snapshot before
  rounding to the board's carried figure).
- **growth_multiplier** — `1 + clamp(change_7d, −60, +120) / 100 × 0.35`.
  Seven-day TVL momentum counts, but damped: a protocol that doubles in a
  week is interesting, not automatically twice as valuable, and a bad week
  is not a death sentence either.
- **breadth_multiplier** — `1 + 0.04 × min(chains − 1, 5)`. Each extra chain
  is distribution a launch can reach on day one; the bonus caps at five
  extra chains so chain-count alone cannot carry a row.
- **maturity_multiplier** — `0.6 + min(age_days, 1095) / 1095 × 0.4`, where
  age is the time since DefiLlama first tracked the protocol. Running for
  years with no token is evidence of staying power; a protocol listed last
  month starts at the 0.6 floor. An unknown age is priced at 365 days.

Every multiplier is rounded to four decimal places *before* it is used, and
the rounded figures are carried on the board row itself. That is deliberate:
the dashboard recomputes each row from those carried figures and lands on
exactly the number `board.json` states, so the page and the data can be
checked against each other by eye, in the detail view.

## What the board holds

- **All 40 watchlist protocols.** The watchlist is the floor: TVL at or
  above the snapshot's $50M line, no token on record, and not a wrapped,
  staked or bridged product of a token that already trades.
- **186 early rows below the floor.** Every other rankable pre-token
  protocol the snapshot carries (pre-token, not an exchange, not a
  versioned pool of another protocol), taken by TVL. The radar exists to
  find launches early, so the floor is never the whole board.
- **Live-token protocols are never ranked.** They already have a price; the
  dashboard shows the top 24 by market cap in their own view, at the
  market's numbers rather than the model's.

## Farm plans

Each row's six steps are generated from the protocol's own record — its
category picks the core action (supply to a lending market, provide DEX
liquidity, bridge and use the funds, stake, post margin, and so on), its
first chain picks the gas band (Ethereum ≈ $8 a transaction, most L2s ≈ 50¢,
Solana ≈ 5¢), its TVL picks the suggested capital ($50–$250), and its age
picks the hold (30–60 days, long enough to appear in more than one snapshot
of activity). Every step states its cost and its time. The dashboard
regenerates the same plan in the page from the same inputs, so what the
detail view shows is what `board.json` carries.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <path-to-snapshot.json>
```

Node 22.18 or later, standard library only — there is nothing to install.
This writes:

- `out/board.json` — the ranked board (`{"rows": [...]}`, ranks 1..N,
  implied values non-increasing with rank),
- `out/data.js` — the dashboard's whole dataset as one script,
- `out/dashboard/` and `out/screenshots/` — copied from this repository,
- `out/dossier.json` — the dossier the scorer compares byte for byte,
  produced by the vendored `buildDossier`.

Open `out/dashboard/index.html` in a browser to use the radar. The page
makes no network calls; every figure it shows is in `data.js`.

## Verify the board yourself

Three checks anyone can run against the output:

1. **Coverage** — every slug in the snapshot's `watchlist` appears among
   the board's rows.
2. **Order** — ranks are exactly 1..N and `implied_value_usd` never rises
   as rank ascends.
3. **Arithmetic** — pick any row and multiply: TVL × the four multipliers
   printed in its detail view equals its implied value, exactly. The
   program refuses to write a board that fails the first two checks
   (`boardIssue` in `lib/model.ts`), and the third holds because the
   multipliers are rounded before use, not after.

## Layout

- `main.ts` — the entrypoint: snapshot in, board + dashboard + dossier out.
- `lib/model.ts` — the radar-2 model: calibration, pricing, farm plans,
  board assembly and the board's self-check.
- `dashboard/` — the static page (board, filters, detail drawer, live view).
- `screenshots/` — the board, a detail view and a filtered view.
- `vendor/makefun-board.ts` — make.fun's dossier library, vendored.
- `docs/MODEL.md` — the model design in depth, including what radar-2
  deliberately does not do.

---

<sub>Entered on [make.fun](https://make.fun/?ref=imjac0b&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
