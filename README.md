# Pink Pony Club

Beat the pink tax: a gamified community app built at a minihackathon.

- **Hunt** real products (Open Beauty Facts) and see real crowd-sourced prices (Open Prices)
- **Swipe & Train** a Twin Matcher model by labelling swap pairs
- **Lab**: a from-scratch Pink Detector (logistic regression) trained in the browser
- **Quests, Club, Board**: XP, badges, community recs and ratings

## Run
Open `index.html` in a browser. No install or server needed.

## Refresh the data
`node scripts/fetch-data.mjs` (Node 18+). It pulls real products and prices into `data/real-data.js`.
`node scripts/selftest.mjs` checks that the models learn.

Data © Open Beauty Facts and Open Prices contributors (ODbL).
Community posts, ratings and the leaderboard are stored locally in the browser (demo).
