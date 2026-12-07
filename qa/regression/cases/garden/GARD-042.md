---
id: GARD-042
title: The Snap grid toggle shows and hides a grid over the canvas, and it is on by default
area: garden
tags: [garden, grid, snap]
priority: P2
---

## Preconditions
- A signed-in user who is the Admin of one farm whose garden has a rectangle bed "Alpha Bed" (3 m × 1.5 m), created through the API, and who has never touched the Snap grid toggle.

## Steps
1. On Home, choose **Garden Assistant**.
   - Expect: the toolbar's **Snap grid** button is pressed.
   - Expect: the snap grid is drawn on the canvas.
2. Press **Snap grid**.
   - Expect: the **Snap grid** button is not pressed and the snap grid is gone.
3. Press **Snap grid** again.
   - Expect: the **Snap grid** button is pressed and the snap grid is back.

## Not covered
- Line spacing in each unit system, thinning when zoomed out, and masking inside beds (visual or pixel-level).
