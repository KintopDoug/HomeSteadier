---
id: GARD-073
title: The panel warns when a planting area extends outside its bed
area: garden
tags: [garden, plantings, warning]
priority: P2
---

## Preconditions
- A signed-in user who is the Admin of one farm with a 4 m by 3 m bed named "Alpha Bed" that has a "Tomato" planting area filling most of it (created through the API).

## Steps
1. On Home, choose **Garden Assistant** and click Alpha Bed.
   - Expect: the planting list shows the "Tomato" row, with no "outside bed" text and no warning.
2. Shrink the bed to 1 m by 1 m through the API, reload the page (the garden stays open) and click Alpha Bed.
   - Expect: a warning reads "A planting area extends outside this bed. Move or delete it."
   - Expect: the "Tomato" row says "outside bed".
