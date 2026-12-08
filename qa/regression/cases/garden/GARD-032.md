---
id: GARD-032
title: Delete removes a selected polygon corner but never leaves fewer than three
area: garden
tags: [garden, polygon, edit, negative]
priority: P1
---

## Preconditions
- A signed-in user who is the Admin of one farm with one polygon bed named "Poly Bed" that has four corners.

## Steps
1. On Home, choose **Garden Assistant**, click Poly Bed, and click the **Corner 1** handle.
   - Expect: four corner handles (Corner 1 to Corner 4) are shown.
2. Press Delete.
   - Expect: only three corner handles remain, and the details panel lists three sides, "Side 1" to "Side 3", and no "3 corners" text.
   - Expect: the bed read back through the API has exactly 3 vertices.
3. Click the **Corner 1** handle and press Delete again.
   - Expect: a warning says "A polygon needs at least 3 corners.".
   - Expect: three corner handles remain, and the bed read back through the API still has 3 vertices.

## Not covered
- Removing a corner through the right-click menu, adding a corner by double-clicking an edge, and dragging corners.
