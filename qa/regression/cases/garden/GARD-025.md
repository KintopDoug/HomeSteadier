---
id: GARD-025
title: A polygon with fewer than three corners cannot be closed
area: garden
tags: [garden, draw, polygon, negative]
priority: P2
---

## Preconditions
- A signed-in user who is the Admin of one farm that has no beds.

## Steps
1. On Home, choose **Garden Assistant**, press **Polygon**, click two different points on the canvas, and press Enter.
   - Expect: a warning says "A polygon needs at least 3 corners."
   - Expect: no "New bed" panel appears.
   - Expect: the garden's beds read back through the API are an empty list.

## Not covered
- The 50 corner maximum.
