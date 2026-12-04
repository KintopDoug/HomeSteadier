---
id: GARD-028
title: A polygon corner that would make the edges cross is refused
area: garden
tags: [garden, draw, polygon, negative]
priority: P1
---

## Preconditions
- A signed-in user who is the Admin of one farm that has no beds.

## Steps
1. On Home, choose **Garden Assistant**, press **Polygon**, click two corners side by side on a horizontal line, then click a third corner below the first.
   - Expect: no warning is shown.
2. Move the pointer to a point above the horizontal line so that the edge from the third corner would cross the first edge.
   - Expect: the drawing is marked as refused (a red marker is drawn at the pointer).
3. Click there.
   - Expect: a warning says "That corner would make the edges cross.".
4. Press Enter, name the bed "No Cross" and press **Save**.
   - Expect: the bed saved through the API has shape "polygon" and exactly 3 vertices, so the refused corner was not added.

## Not covered
- The maximum of 50 corners, and the API refusing a self-intersecting polygon on save (an API-only check).
