---
id: GARD-078
title: Fill bed creates one planting area covering the whole bed, and it survives a reload
area: garden
tags: [garden, plantings, fill, smoke]
priority: P1
---

## Preconditions
- A signed-in user who is the Admin of one farm with one rectangle bed named "Alpha Bed" that is 4 m wide and 3 m long.

## Steps
1. On Home, choose **Garden Assistant**, click Alpha Bed and look at the Plantings section before picking a crop.
   - Expect: **Fill bed** is disabled.
2. Type "tom" in **Search crops** and choose "Tomato".
   - Expect: **Fill bed** is enabled.
3. Press **Fill bed**.
   - Expect: the planting list shows one row for "Tomato" with a plant count.
   - Expect: the beds read back through the API list one rectangle planting area for "Tomato" in Alpha Bed whose width is 4 and length is 3, the full size of the bed.
4. Reload the page (the garden stays open) and click Alpha Bed.
   - Expect: the planting list still shows the "Tomato" row.

## Not covered
- Polygon, circle and rotated beds, and undo of a fill (the plain planting undo is covered by GARD-071).
