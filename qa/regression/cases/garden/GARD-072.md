---
id: GARD-072
title: Clicking corners with Draw polygon and pressing Enter saves a polygon planting area
area: garden
tags: [garden, plantings, draw, polygon]
priority: P2
---

## Preconditions
- A signed-in user who is the Admin of one farm with one rectangle bed named "Alpha Bed".

## Steps
1. On Home, choose **Garden Assistant**, click Alpha Bed, pick "Tomato" in **Search crops** and press **Draw polygon**.
   - Expect: the panel says "Click each corner inside the bed, then click the first corner or press Enter to close."
2. Click three corners inside Alpha Bed.
   - Expect: a polygon draft is drawn and the planting list is still empty ("No planting areas yet").
3. Press Enter.
   - Expect: the planting list shows a "Tomato" row.
   - Expect: the beds read back through the API list one polygon planting area with 3 vertices.

## Not covered
- Backspace, Shift angle locking and refusing a corner outside the bed.
