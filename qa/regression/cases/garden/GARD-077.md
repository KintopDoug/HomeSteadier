---
id: GARD-077
title: Dragging a planting area from corner to corner of a bed whose width is not a whole number of grid steps covers the whole bed
area: garden
tags: [garden, plantings, draw, snap]
priority: P2
---

## Preconditions
- A signed-in user who is the Admin of one farm with one rectangle bed named "Alpha Bed" that is 2 ft 6 in wide and 4 ft long (0.762 m by 1.2192 m), so its edges fall between 6 in grid points. The unit system is Imperial.

## Steps
1. On Home, choose **Garden Assistant**, click Alpha Bed, pick "Tomato" in **Search crops** and press **Draw rectangle**.
   - Expect: the panel says "Drag inside the bed to draw a Tomato area. Esc cancels."
2. Press just inside the top-left corner of Alpha Bed, drag to just inside its bottom-right corner and release.
   - Expect: the planting list shows one row for "Tomato".
   - Expect: the beds read back through the API list one rectangle planting area whose width is 0.762 and whose length is 1.2192, the full size of the bed.

## Not covered
- Rotated, circle and polygon beds, moving an area flush to an edge, and metric beds. Pixel-exact placement at the very corner pixel is not asserted: the drag starts a few pixels inside the corner.
