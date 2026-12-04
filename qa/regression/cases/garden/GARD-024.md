---
id: GARD-024
title: Clicking corners with the Polygon tool and clicking the first corner closes the shape and saves a polygon bed
area: garden
tags: [garden, draw, polygon, smoke]
priority: P1
---

## Preconditions
- A signed-in user who is the Admin of one farm that has no beds.

## Steps
1. On Home, choose **Garden Assistant**, press **Polygon** in the toolbar, click one point on the canvas, then move the pointer away without clicking.
   - Expect: a dashed edge with a length label is visible from the corner to the pointer.
2. Click three more points to make four corners of a square, then click the first corner again.
   - Expect: a "New bed" panel opens.
3. Type "Corner Bed" in **Name** and press **Save**.
   - Expect: the panel closes and "Corner Bed" is drawn on the canvas.
   - Expect: the garden's beds read back through the API contain exactly one bed named "Corner Bed", shape "polygon", with 4 vertices.

## Not covered
- Closing with Enter, Shift angle locking, and snapping in metric units.
