---
id: GARD-027
title: Backspace removes the last polygon corner
area: garden
tags: [garden, draw, polygon, keyboard]
priority: P2
---

## Preconditions
- A signed-in user who is the Admin of one farm that has no beds.

## Steps
1. On Home, choose **Garden Assistant**, press **Polygon**, and click four corners of a square.
   - Expect: no "New bed" panel appears.
2. Press Backspace, then press Enter.
   - Expect: a "New bed" panel opens.
3. Type "Triangle" in **Name** and press **Save**.
   - Expect: the garden's beds read back through the API contain exactly one bed named "Triangle", shape "polygon", with 3 vertices.

## Not covered
- Esc cancelling a polygon in progress.
