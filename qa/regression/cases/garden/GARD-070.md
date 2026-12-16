---
id: GARD-070
title: A planting area's crop can be changed and the area deleted
area: garden
tags: [garden, plantings, edit, delete]
priority: P1
---

## Preconditions
- A signed-in user who is the Admin of one farm with one rectangle bed named "Alpha Bed" that already has a "Tomato" planting area (created through the API).

## Steps
1. On Home, choose **Garden Assistant** and click Alpha Bed.
   - Expect: the planting list shows one "Tomato" row.
2. Type "carr" in **Search crops** and choose "Carrot", then click the "Tomato" row to select it and press **Change selected area to Carrot**.
   - Expect: the row now reads "Carrot" and no "Tomato" row remains.
   - Expect: the beds read back through the API list one planting area with crop "Carrot".
3. Press the **Delete Carrot area** button on the row.
   - Expect: the panel says "No planting areas yet".
   - Expect: the beds read back through the API have no planting areas.

## Not covered
- Moving a planting area by dragging.
