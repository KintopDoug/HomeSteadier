---
id: GARD-024
title: Clicking corners with the Polygon tool and pressing Enter saves a polygon bed
area: garden
tags: [garden, draw, polygon, smoke]
priority: P1
---

## Preconditions
- A signed-in user who is the Admin of one farm that has no beds.

## Steps
1. On Home, choose **Garden Assistant**, press **Polygon** in the toolbar, and click four corners of a square on the canvas, well apart.
   - Expect: a dashed edge from the last corner to the pointer is drawn with a length label showing a number.
2. Press Enter.
   - Expect: a "New bed" panel opens with **Name** and **Sunlight hours**, and no **Width**, **Length** or **Diameter** field.
3. Type "Corner Bed" in **Name** and press **Save**.
   - Expect: the panel closes and "Corner Bed" is drawn on the canvas.
   - Expect: the garden's beds read back through the API contain exactly one bed named "Corner Bed", shape "polygon", with 4 vertices whose smallest x and smallest y are both 0 (bed-local coordinates).
4. Click the bed.
   - Expect: the details panel shows "Shape: Polygon" and no "Dimensions" or "corners" line.

## Not covered
- Snapping to the unit step in metric, the Shift angle locks, and the exact bounding-box position.
