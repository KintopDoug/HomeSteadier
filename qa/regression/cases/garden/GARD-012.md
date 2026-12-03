---
id: GARD-012
title: Selecting a bed opens a details panel with its name, shape, dimensions and sunlight
area: garden
tags: [garden, selection, details]
priority: P2
---

## Preconditions
- A signed-in user who is the Admin of one farm (Imperial units) whose garden has a rectangle bed "Alpha Bed" (3 m × 1.5 m, 6 sunlight hours) and a circle bed "Bravo Bed" (radius 1 m, 4 sunlight hours), created through the API, far apart.

## Steps
1. On Home, choose **Garden Assistant**.
   - Expect: no bed details panel is shown.
2. Click Alpha Bed.
   - Expect: the details panel shows the heading "Alpha Bed", "Shape: Rectangle", "Dimensions: 9' 10" × 4' 11"" and "Sunlight: 6 hours".
3. Click Bravo Bed.
   - Expect: the details panel shows the heading "Bravo Bed", "Shape: Circle", "Dimensions: 6' 7" diameter" and "Sunlight: 4 hours".
