---
id: GARD-039
title: The Grid toggle shows and hides a grid inside beds, and it is on by default
area: garden
tags: [garden, grid]
priority: P2
---

## Preconditions
- A signed-in user who is the Admin of one farm whose garden has a rectangle bed "Alpha Bed" (3 m × 1.5 m), created through the API, and who has never touched the Grid toggle.

## Steps
1. On Home, choose **Garden Assistant**.
   - Expect: the toolbar's **Grid** button is pressed.
   - Expect: grid lines are drawn inside Alpha Bed.
2. Press **Grid**.
   - Expect: the **Grid** button is not pressed and Alpha Bed has no grid lines.
3. Press **Grid** again.
   - Expect: the **Grid** button is pressed and the grid lines are back in Alpha Bed.

## Not covered
- Pixel-accurate clipping to the bed's shape, rotation of the grid with the bed, and constant stroke width when zooming (visual).
