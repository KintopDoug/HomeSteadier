---
id: GARD-043
title: The Snap grid setting survives a reload
area: garden
tags: [garden, grid, snap]
priority: P2
---

## Preconditions
- A signed-in user who is the Admin of one farm whose garden has a rectangle bed "Alpha Bed" (3 m × 1.5 m), created through the API.

## Steps
1. On Home, choose **Garden Assistant**, then press **Snap grid** to turn it off.
   - Expect: the **Snap grid** button is not pressed and the snap grid is gone.
2. Reload the page.
   - Expect: the **Snap grid** button is still not pressed and the snap grid is still gone.
3. Press **Snap grid** to turn it on, then reload the page.
   - Expect: the **Snap grid** button is pressed and the snap grid is drawn.
