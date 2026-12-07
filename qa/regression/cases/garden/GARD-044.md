---
id: GARD-044
title: The Snap grid and Grid toggles work independently of each other
area: garden
tags: [garden, grid, snap]
priority: P2
---

## Preconditions
- A signed-in user who is the Admin of one farm whose garden has a rectangle bed "Alpha Bed" (3 m × 1.5 m), created through the API.

## Steps
1. On Home, choose **Garden Assistant**, then press **Grid** to turn it off.
   - Expect: **Grid** is not pressed, Alpha Bed has no grid lines, **Snap grid** is still pressed and the snap grid is still drawn.
2. Press **Snap grid** to turn it off.
   - Expect: both buttons are not pressed, Alpha Bed has no grid lines and the snap grid is gone.
3. Press **Grid** to turn it on.
   - Expect: **Grid** is pressed and Alpha Bed has grid lines, while **Snap grid** is not pressed and the snap grid is still gone.
