---
id: GARD-076
title: Plants are drawn with their crop's own icon, or its family's icon when it has none
area: garden
tags: [garden, plantings, sprites]
priority: P2
---

## Preconditions
- A signed-in user who is the Admin of one farm with one rectangle bed named "Alpha Bed" (4 m by 3 m) holding two 1 m by 1 m rectangle planting areas side by side (centred 1 m left and 1 m right of the bed centre), one of "Tomato" (has its own icon) and one of "Kohlrabi" (no icon of its own; a Brassicaceae crop), created through the API.

## Steps
1. On Home, choose **Garden Assistant**.
   - Expect: Alpha Bed draws plant sprites for both areas, and the Tomato plants use the tomato icon (`#crop-icon-tomato`).
   - Expect: the Kohlrabi plants use the Brassicaceae family icon (`#crop-icon-brassicaceae`), not the generic leaf and not a broken image.

## Not covered
- How each icon looks, and the icon chosen for every crop in the seed data, which the unit tests of the crop-to-icon mapping cover.
- Icon legibility at minimum and maximum zoom. Below 4 px per plant the canvas draws a tinted fill instead of sprites.
