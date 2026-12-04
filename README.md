# Pink Pony Club

Beat the pink tax. A gamified, community-style web app for spotting when the women's version of a **beauty or toiletry product** costs more than a near-identical men's twin. US-first, prices in USD. Built at a minihackathon.

## What's in it

| Tab | What it does |
|---|---|
| **Files** | Six hard-coded, documented cases (razors, shampoo, deodorant, lotion, body wash) with their men's twins, the premium, and a source for every number. |
| **Shelf** | Real products with photos and real shop prices, filtered to beauty and toiletries. US shelves by default, with a World switch. You can add prices you've seen in a shop. |
| **Quests** | XP, levels (Foal → Alicorn Queen), streak, badges, a monthly challenge, and Price Quests that ask you to fill in missing prices. |
| **Club** | Share product recs (with a photo), rate alternatives, upvote. |
| **Board** | Leaderboard by XP. |

## About the numbers (read this)

The Files tab is **hard-coded**, not computed. Every figure is quoted from its source:

- **NYC Department of Consumer Affairs, "From Cradle to Cane" (Dec 2015)**: Table 5 category averages (hair care +48%, razors +11%, lotion +11%, body wash +6%, deodorant +3%), plus the named product pairs (Schick Hydro Silk vs Hydro 5, Alberto VO5 women's vs men's).
- Cards marked **"avg"** show the study's *category average*. The study named the pairs but the text I could read didn't give each pair's prices, so I didn't invent them.
- It's not one-directional: the same study found women's versions cost more 42% of the time and men's 18%, and shaving cream is about 4% *cheaper* for women. Later research found the gap is mixed by category and that formulations and sizes often differ. Compare unit price and ingredients before swapping.
- These are **2015–2016 figures**. They show the pattern exists, not today's shelf prices.

## Shelf data

Pulled by `scripts/fetch-data.mjs` from two open sources:

- [Open Beauty Facts](https://world.openbeautyfacts.org): products, photos, sizes, categories.
- [Open Prices](https://prices.openfoodfacts.org): crowd-sourced real shop prices, joined by barcode.

"Marketed to women" is a keyword label (name, category and label tags), not a machine-learning prediction.

**Known limits:** US coverage in Open Beauty Facts is thin (about 330 beauty and toiletry products), and only a handful have USD prices. That's what Price Quests are for. Community posts, ratings, your swaps and XP are stored in your browser (`localStorage`). The leaderboard names and the three starter Club posts are demo placeholders, so there is no shared backend yet.

## Run it

Open `index.html` in a browser. No install and no server needed.

Deep links work too, e.g. `index.html#shelf`, `#quest`, `#club`.

## Refresh the shelf data

```bash
node scripts/fetch-data.mjs   # Node 18+, ~10 minutes (the APIs are rate limited)
```

This rewrites `data/real-data.js`. It pulls beauty and toiletry categories worldwide, extra US-only passes, and prefers USD prices.

## Project layout

```
index.html            page structure
css/style.css         retro orange / pink theme
js/app.js             UI, game logic, and the hard-coded case files
data/real-data.js     generated shelf data (do not edit by hand)
scripts/fetch-data.mjs  data pipeline
```

## Credits and licence

Shelf data © Open Beauty Facts and Open Prices contributors, licensed [ODbL](https://opendatacommons.org/licenses/odbl/). Case-file figures from the NYC DCA study and TIME (Mar 2016), as cited in the app.
