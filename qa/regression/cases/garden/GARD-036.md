---
id: GARD-036
title: Clicking empty canvas deselects the selected bed while a draw tool is active
area: garden
tags: [garden, selection, draw]
priority: P2
---

## Preconditions
- A signed-in user who is the Admin of one farm whose garden has one rectangle bed "Alpha Bed", created through the API.

## Steps
1. On Home, choose **Garden Assistant**, press **Rectangle** in the toolbar and click Alpha Bed.
   - Expect: Alpha Bed is marked selected and **Rectangle** is pressed.
2. Click an empty part of the canvas.
   - Expect: Alpha Bed is not selected and **Zoom to bed** is disabled.
   - Expect: **Rectangle** is still pressed, there is no "New bed" panel, and the garden still has exactly one bed.
3. Press **Circle** in the toolbar, click Alpha Bed, then click an empty part of the canvas.
   - Expect: Alpha Bed is selected after the first click and not selected after the second.
   - Expect: there is no "New bed" panel, and the garden still has exactly one bed.
4. Press **Polygon** in the toolbar, click Alpha Bed, then click an empty part of the canvas.
   - Expect: Alpha Bed is selected after the first click and not selected after the second.

## Not covered
- Touch and pen input (covered by unit tests), and the polygon corner that the empty-canvas click starts.
