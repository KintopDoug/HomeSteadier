---
id: GARD-041
title: Grid cells are 1 ft in Imperial and 1 m in Metric
area: garden
tags: [garden, grid, units]
priority: P2
---

## Preconditions
- A signed-in user who is the Admin of one farm (Imperial units) whose garden has a rectangle bed "Alpha Bed" (3 m × 1.5 m), created through the API.

## Steps
1. On Home, choose **Garden Assistant**.
   - Expect: Alpha Bed's grid has 9 vertical and 4 horizontal lines (1 ft cells in a 9' 10" × 4' 11" bed).
2. In the toolbar's "Units" group, press **Metric**.
   - Expect: Alpha Bed's grid has 2 vertical and 1 horizontal line (1 m cells in a 3 m × 1.5 m bed).
3. Press **Imperial**.
   - Expect: the grid has 9 vertical and 4 horizontal lines again.
