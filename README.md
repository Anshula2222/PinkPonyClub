# Pink Pony Club

Beat the pink tax: a gamified community app built at a minihackathon. US-first, prices in USD.

- **Files**: 10 hard-coded, documented pink-tax cases with their men's/boys' twins. Every number is quoted from the cited source (NYC DCA 2015 "From Cradle to Cane", TIME). Pairs with published prices show them; the others show the study's category average, labelled as such.
- **Shelf**: real products with photos (Open Beauty Facts) and real shop prices (Open Prices), US shelves by default; you can add prices yourself.
- **Quests / Club / Board**: XP, badges, community recs and ratings (stored locally in the browser).

## Run
Open `index.html`. No install or server needed.

## Refresh the shelf data
`node scripts/fetch-data.mjs` (Node 18+, about 10 minutes because the APIs are rate limited). Writes `data/real-data.js`.

Shelf data © Open Beauty Facts and Open Prices contributors (ODbL).
