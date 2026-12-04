---
id: GARD-033
title: Dragging the radius handle of a circle bed resizes it and the new radius is saved
area: garden
tags: [garden, circle, resize]
priority: P1
---

## Preconditions
- A signed-in user who is the Admin of one farm with one circle bed named "Round Bed" of radius 1 m.

## Steps
1. On Home, choose **Garden Assistant** and click Round Bed.
   - Expect: a **Resize radius** handle is shown.
2. Drag the **Resize radius** handle 60 px further from the bed's centre and release.
   - Expect: the save status reads "Saved".
   - Expect: the bed read back through the API has a radius greater than 1 m.

## Not covered
- The exact snapped radius, and rectangle and polygon handles.
