---
id: GARD-038
title: Only the selected bed shows its area, in the active unit system
area: garden
tags: [garden, dimensions, selection, units]
priority: P2
---

## Preconditions
- A signed-in user who is the Admin of one farm (Imperial units) whose garden has a rectangle bed "Alpha Bed" (3 m × 1.5 m), created through the API.

## Steps
1. On Home, choose **Garden Assistant**.
   - Expect: Alpha Bed shows no area.
2. Click Alpha Bed.
   - Expect: Alpha Bed shows its area as `48.4 sq ft`.
3. In the toolbar's "Units" group, press **Metric**.
   - Expect: the area reads `4.50 m²`.
4. Click an empty part of the canvas.
   - Expect: Alpha Bed is deselected and shows no area.
