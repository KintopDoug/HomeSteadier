---
id: GARD-020
title: Dragging a bed moves it while the Rectangle or Circle tool is active, without drawing
area: garden
tags: [garden, move, draw]
priority: P1
---

## Preconditions
- A signed-in user who is the Admin of one farm (Imperial units) whose garden has one rectangle bed "Alpha Bed" at position (0, 0), created through the API.

## Steps
1. On Home, choose **Garden Assistant** and press **Rectangle** in the toolbar.
   - Expect: **Rectangle** is pressed.
2. Drag Alpha Bed from its centre 80 px to the right and 50 px down, then release.
   - Expect: the details panel shows "Saved" and there is no "New bed" panel.
   - Expect: the bed read back through the API has moved right and down, and the garden still has exactly one bed.
   - Expect: **Rectangle** is still pressed.
3. Press **Circle** in the toolbar and drag Alpha Bed from its centre another 60 px to the right, then release.
   - Expect: the details panel shows "Saved" and there is no "New bed" panel.
   - Expect: the bed's X position read back through the API is greater than after step 2, and the garden still has exactly one bed.
   - Expect: **Circle** is still pressed.

## Not covered
- Touch input, and holding Space to pan over a bed.
