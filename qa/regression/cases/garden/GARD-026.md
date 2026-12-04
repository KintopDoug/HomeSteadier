---
id: GARD-026
title: A polygon corner that would make the edges cross is refused
area: garden
tags: [garden, draw, polygon, negative]
priority: P1
---

## Preconditions
- A signed-in user who is the Admin of one farm that has no beds.

## Steps
1. On Home, choose **Garden Assistant**, press **Polygon**, and click three corners: top left, top right, bottom right.
   - Expect: no warning is shown.
2. Click a point above the top edge, so that the new edge would cross the first edge.
   - Expect: a warning says "That corner would make the edges cross."
3. Click the bottom left corner, press Enter, name the bed "No Cross" and press **Save**.
   - Expect: the refused point was not added: the garden's beds read back through the API contain exactly one bed named "No Cross", shape "polygon", with 4 vertices.

## Not covered
- The server's own refusal of a self-crossing polygon sent directly to the API.
