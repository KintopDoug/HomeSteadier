---
id: GARD-027
title: A polygon with fewer than three corners cannot be closed
area: garden
tags: [garden, draw, polygon, negative]
priority: P2
---

## Preconditions
- A signed-in user who is the Admin of one farm that has no beds.

## Steps
1. On Home, choose **Garden Assistant**, press **Polygon**, click two corners and press Enter.
   - Expect: a warning says "A polygon needs at least 3 corners." and no "New bed" panel opens.
   - Expect: the garden's beds read back through the API are an empty list.
