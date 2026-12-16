---
id: GARD-069
title: A planting area drawn outside the bed is refused and nothing is saved
area: garden
tags: [garden, plantings, draw, negative]
priority: P1
---

## Preconditions
- A signed-in user who is the Admin of one farm with one rectangle bed named "Alpha Bed".

## Steps
1. On Home, choose **Garden Assistant**, click Alpha Bed, pick "Tomato" in **Search crops** and press **Draw rectangle**.
   - Expect: the panel says "Drag inside the bed to draw a Tomato area. Esc cancels."
2. Press inside Alpha Bed, drag well past its right edge and release.
   - Expect: a warning reads "The planting area must lie inside the bed. Nothing was saved."
   - Expect: the panel still says "No planting areas yet".
   - Expect: the beds read back through the API have no planting areas.
3. Press and drag inside Alpha Bed and release.
   - Expect: the warning is gone and the planting list shows a "Tomato" row.
   - Expect: the beds read back through the API list one planting area.

## Not covered
- Polygon corners outside the bed, and rotated, circle or polygon beds.
