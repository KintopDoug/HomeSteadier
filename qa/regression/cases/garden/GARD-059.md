---
id: GARD-059
title: A tap or an Esc-cancelled drag with the Ruler tool creates no ruler
area: garden
tags: [garden, ruler, negative]
priority: P3
---

## Preconditions
- A signed-in user who is the Admin of one farm with an empty garden.

## Steps
1. On Home, choose **Garden Assistant**, press **Ruler**, and click once on the canvas without dragging.
   - Expect: no ruler is drawn and **Clear rulers** is disabled.
2. Press and drag on the canvas without releasing.
   - Expect: a ruler preview is visible.
3. Press **Esc**, then release the mouse.
   - Expect: the preview is gone, no ruler is drawn and **Clear rulers** is disabled.

## Not covered
- Two-finger cancel on touch.
