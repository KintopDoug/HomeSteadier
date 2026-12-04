---
id: GARD-025
title: Clicking the first corner closes the polygon
area: garden
tags: [garden, draw, polygon]
priority: P2
---

## Preconditions
- A signed-in user who is the Admin of one farm that has no beds.

## Steps
1. On Home, choose **Garden Assistant**, press **Polygon**, and click four corners of a square.
   - Expect: no "New bed" panel is shown yet.
2. Click the first corner again.
   - Expect: a "New bed" panel opens.
   - Expect: after naming the bed "Closed Bed" and pressing **Save**, the garden's beds read back through the API contain exactly one bed named "Closed Bed", shape "polygon", with 4 vertices.
