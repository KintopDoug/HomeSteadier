---
id: GARD-062
title: A selected polygon bed labels every edge and lists its side lengths, and unselected polygons show no edge labels
area: garden
tags: [garden, polygon, dimensions, selection]
priority: P2
---

## Preconditions
- A signed-in user who is the Admin of one farm whose garden has two polygon beds, created through the API, far apart: "Poly A", a 4 m × 2 m rectangle-shaped polygon, and "Poly B", a 3-4-5 m right triangle (placed so the details panel does not cover it, select it first).

## Steps
1. On Home, choose **Garden Assistant**, and in the toolbar's "Units" group press **Metric**.
   - Expect: neither polygon shows any edge length labels.
2. Click Poly B.
   - Expect: Poly B shows three edge labels reading `3.00 m`, `4.00 m` and `5.00 m` (the closing edge included), and Poly A shows none.
   - Expect: the details panel shows "Shape: Polygon", lists "Side 1: 3.00 m", "Side 2: 4.00 m" and "Side 3: 5.00 m", and has no "Dimensions" or "corners" line.
3. Click Poly A.
   - Expect: Poly A shows four edge labels reading `4.00 m`, `2.00 m`, `4.00 m` and `2.00 m`, and Poly B shows none.
   - Expect: the details panel lists "Side 1" to "Side 4" with those lengths.

## Not covered
- Label placement outside the shape, the label size and hiding on short edges (visual), the live label while drawing a polygon (see GARD-024), and the Imperial format.
