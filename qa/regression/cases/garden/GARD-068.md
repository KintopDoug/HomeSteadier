---
id: GARD-068
title: Dragging inside a bed with Draw rectangle saves a planting area that survives a reload
area: garden
tags: [garden, plantings, draw, smoke]
priority: P1
---

## Preconditions
- A signed-in user who is the Admin of one farm with one rectangle bed named "Alpha Bed".

## Steps
1. On Home, choose **Garden Assistant**, click Alpha Bed, type "tom" in **Search crops** and choose "Tomato".
   - Expect: **Draw rectangle** is enabled.
2. Press **Draw rectangle**, then press and drag inside Alpha Bed and release.
   - Expect: the planting list shows one row for "Tomato" with an area and a plant count.
   - Expect: the area is drawn on the canvas.
   - Expect: the beds read back through the API list one rectangle planting area for "Tomato" in Alpha Bed.
3. Reload the page (the garden stays open) and click Alpha Bed.
   - Expect: the planting list still shows the "Tomato" row and the area is drawn on the canvas.

## Not covered
- Drawing on a rotated bed, and touch input.
