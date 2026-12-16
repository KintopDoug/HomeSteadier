---
id: GARD-075
title: A very large planting area is drawn as a tinted fill instead of thousands of plant sprites
area: garden
tags: [garden, plantings, sprites, slow]
priority: P2
---

## Preconditions
- A signed-in user who is the Admin of one farm with one rectangle bed named "Alpha Bed" (6 m by 6 m) holding one 5 m by 5 m rectangle planting area of "Radish", created through the API.

## Steps
1. On Home, choose **Garden Assistant**.
   - Expect: the garden shows Alpha Bed with a tinted fill over the Radish area and no individual plant sprites.
2. Press **Zoom in** on the toolbar.
   - Expect: the zoom level shown in the toolbar increases and the tinted fill is still shown.

## Not covered
- The tinted fill at minimum zoom for small sprites.
