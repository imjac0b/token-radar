# radar-2: the model design

This document explains how the token launch radar prices a protocol that
records no token yet, why each design decision was taken, and — just as
importantly — what the model refuses to claim. It describes the code in
`lib/model.ts`; the README gives the shorter tour.

## The question the model answers

An implied value here is a conditional statement: *if* this protocol issued
a token today, and *if* the market priced that token the way it prices
comparable live tokens, what market capitalisation would follow from the
protocol's current record? The model says nothing about whether a launch
will happen, or when. A protocol can sit at rank 1 for years and never
issue anything; the board is a farming priority list, not a prediction
market.

## Why category calibration is the anchor

The obvious first model — the one the kit's starter ships — is a single
flat multiple: implied = TVL × 0.25, adjusted. It has one virtue (it is
hard to game) and one fatal flaw: it asserts that a dollar of lending TVL
and a dollar of DEX TVL support the same token value. The snapshot's own
live-token protocols disagree, measurably:

| Category (live protocols) | Median mcap / TVL |
| --- | --- |
| Lending | ≈ 0.13× |
| Dexs | ≈ 0.34× |
| Canonical Bridge | ≈ 0.75× |
| Global live median | ≈ 0.17× |

Those gaps are not noise; they reflect how much fee revenue and governance
value a dollar of TVL typically carries in each business. A radar that
ignores them systematically over-prices lending protocols and under-prices
bridges. So radar-2's anchor is empirical: for each category, take every
live-token protocol in the snapshot (it must record a market cap and a
positive TVL), form the ratio mcap/TVL, and use the category's **median**
ratio as the multiple for its pre-token members.

Three guardrails keep the anchor honest:

- **Median, not mean.** One meme-priced outlier cannot drag a whole
  category's multiple behind it.
- **A minimum of 3 live samples.** Below that, a "category multiple" is an
  anecdote; the protocol falls back to the global live median instead.
- **A clamp to [0.02×, 2.0×].** A thin or strange category can be wrong,
  but it cannot be allowed to dominate the board on its own.

Because the multiples are computed from the snapshot at run time, the
model has no hand-kept table to go stale. Run it on next year's snapshot
and categories re-price themselves; a category that does not exist yet
gets the global median until it has three live members of its own.

## The three adjustments

The anchor prices a *typical* protocol of the category. Three factors then
move an individual protocol away from typical, each deliberately small —
the anchor should dominate; the adjustments break ties and reward quality.

### Momentum: damped on purpose

`growth_multiplier = 1 + clamp(change_7d, −60, +120) / 100 × 0.35`

Seven-day TVL growth is the fastest signal in the snapshot, and the
noisiest. A protocol can double its TVL in a week on one mercenary
incentive program. The clamp bounds the input to [−60%, +120%] and the
0.35 weight means even a capped surge adds at most +42% to the price,
while a bad week costs at most −21%. Momentum can promote a row; it
cannot manufacture one.

### Breadth: distribution is worth something, capped

`breadth_multiplier = 1 + 0.04 × min(chains − 1, 5)`

A protocol live on six chains launches to six audiences at once, and its
TVL has survived six integration efforts. Each extra chain adds 4%, up to
+20% at five extra chains. The cap exists because chain count is cheap to
inflate — deployments on dormant chains should not keep paying.

### Maturity: time without a token is evidence

`maturity_multiplier = 0.6 + min(age_days, 1095) / 1095 × 0.4`

Age is measured from the day DefiLlama began tracking the protocol to the
snapshot's `as_of` date. A protocol that has operated for three years
without a token has demonstrated it can run, keep TVL and resist the
temptation to launch early; it earns the full 1.0. A brand-new protocol
starts at 0.6 — not zero, because new protocols are exactly what an early
radar is for, but discounted until they have a record. Three years
(1095 days) is where the bonus saturates: beyond that, extra age adds
little information. When the snapshot records no listing date, the model
uses 365 days — a neutral prior, neither the floor nor the ceiling.

## Rounding as a correctness feature

Every multiplier is rounded to four decimal places before the
multiplication, and the rounded values are stored on the board row.
Without this, the dashboard's recomputation of a row (which is part of
the entry: the detail view shows its work) would drift from `board.json`
by rounding differences and the page would appear to contradict the data.
With it, `tvl × category × growth × breadth × maturity` in a browser, in
Node, or on paper gives the board's number exactly. Determinism is also
why the program's two grading runs produce identical bytes: there is no
clock, no randomness and no network anywhere in the pipeline.

## Board assembly: floor, then frontier

Coverage is a rule, not a ranking outcome. The board first takes **every**
watchlist slug — all 40 — regardless of score, because the watchlist is
the set the bounty defines as unmissable. It then adds the frontier:
every other protocol that is pre-token, is not an exchange, and is not a
versioned pool of another protocol (a name ending in "V2" or "2.0" is a
deployment, not a launch candidate), below the watchlist's TVL floor,
taken in TVL order up to the model's early-rows budget. On the sealed
snapshot that yields 186 early rows and a 226-row board. Only then is
everything scored and sorted. Live-token protocols are excluded from the
ranking entirely and shown separately at market prices: mixing facts into
a model's ranking would corrupt both.

## Farm plans as generated advice

A farm plan is a function of four record fields — category, first chain,
TVL, age — and nothing else. The category selects the core action and the
weekly recurring action from per-category playbooks (a lending loop is
borrow/repay; a DEX loop is swap/rebalance; a bridge loop alternates
direction). The first chain selects a gas band grounded in what those
chains actually cost, so a Base farm reads in cents and an Ethereum farm
in dollars, and the plan's stated costs are the ones a farmer will meet.
TVL selects a capital tier ($50–$250: enough to register, not enough to
regret) and age selects the hold window (30–60 days, spanning more than
one activity snapshot). Six steps, each with an action, a cost and a
time, in the same order for every protocol: wallet hygiene, open the
position, weekly qualifying action, hold, claim safely, log everything.

## What radar-2 deliberately does not do

- **No name is special-cased.** No allowlists, no denylists, no "this one
  is definitely launching" boosts. The same function scores every row,
  which is what makes the board auditable.
- **No launch probability.** The snapshot carries no signal honest enough
  to price *whether* a token comes, so the model doesn't fake one.
- **No external data.** Everything derives from the sealed snapshot, so
  the entry is reproducible by anyone with the same input — including
  the grader, twice, byte for byte.
- **No precision theatre.** Implied values are whole dollars from a
  deliberately coarse model. They rank protocols; they do not appraise
  them.
