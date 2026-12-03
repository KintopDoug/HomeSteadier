---
id: GARD-011
title: A drag smaller than one snap step draws nothing
area: garden
tags: [garden, draw, negative]
priority: P3
---

## Preconditions
- A signed-in user who is the Admin of one farm that has no beds.

## Steps
1. On Home, choose **Garden Assistant**, press **Rectangle**, and drag on the canvas by a single pixel.
   - Expect: no "New bed" panel appears.
2. Drag across the canvas 200 px wide but with no vertical movement.
   - Expect: no "New bed" panel appears.
3. Drag a normal rectangle across the canvas and release.
   - Expect: the "New bed" panel opens, so the tool still works.
