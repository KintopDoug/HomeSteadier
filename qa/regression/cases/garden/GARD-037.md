---
id: GARD-037
title: A rectangle bed is labelled with its width and length in the active unit system
area: garden
tags: [garden, dimensions, units]
priority: P2
---

## Preconditions
- A signed-in user who is the Admin of one farm (Imperial units) whose garden has a rectangle bed "Alpha Bed" (3 m × 1.5 m), created through the API.

## Steps
1. On Home, choose **Garden Assistant**.
   - Expect: Alpha Bed's width label reads `9' 10"` and its length label reads `4' 11"`.
2. In the toolbar's "Units" group, press **Metric**.
   - Expect: the width label reads `3.00 m` and the length label reads `1.50 m`.
3. Press **Imperial**.
   - Expect: the labels read `9' 10"` and `4' 11"` again.

## Not covered
- Circle diameter and polygon edge labels, fixed on-screen size when zooming, upright text on rotated beds, hiding labels on short edges and live labels while drawing (label placement and overlap are visual).
