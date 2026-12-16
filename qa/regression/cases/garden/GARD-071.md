---
id: GARD-071
title: Undo and Redo remove and bring back a drawn planting area
area: garden
tags: [garden, plantings, undo]
priority: P1
---

## Preconditions
- A signed-in user who is the Admin of one farm with one rectangle bed named "Alpha Bed".

## Steps
1. On Home, choose **Garden Assistant**, click Alpha Bed, pick "Tomato" in **Search crops**, press **Draw rectangle** and drag inside the bed.
   - Expect: the planting list shows a "Tomato" row.
2. Press **Undo**.
   - Expect: the panel says "No planting areas yet" and the beds read back through the API have no planting areas.
3. Press **Redo**.
   - Expect: the planting list shows the "Tomato" row again and the API lists one planting area for "Tomato".

## Not covered
- Undoing crop changes and deletes, and Ctrl+Z.
