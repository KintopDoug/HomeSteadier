---
id: GARD-074
title: A 1 m by 1 m planting area of a 12 in crop is drawn as nine plants and the panel says 9 plants
area: garden
tags: [garden, plantings, sprites]
priority: P2
---

## Preconditions
- A signed-in user who is the Admin of one farm with one rectangle bed named "Alpha Bed" (4 m by 3 m) holding one 1 m by 1 m rectangle planting area of "Corn" (a 12 in crop), created through the API.

## Steps
1. On Home, choose **Garden Assistant**.
   - Expect: the garden shows Alpha Bed with nine plant sprites drawn inside the Corn area.
2. Click Alpha Bed.
   - Expect: the planting list shows one "Corn" row that says "9 plants".

## Not covered
- Plant positions and sprite size, which the unit tests of the layout cover.
