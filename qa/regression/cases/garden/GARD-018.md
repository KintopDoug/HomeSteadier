---
id: GARD-018
title: Dragging with the Circle tool from the centre outward and saving creates a circular bed
area: garden
tags: [garden, draw, circle]
priority: P1
---

## Preconditions
- A signed-in user who is the Admin of one farm that has no beds.

## Steps
1. On Home, choose **Garden Assistant**, press **Circle** in the toolbar, and press and drag outward on the canvas without releasing.
   - Expect: a dashed preview circle and a size label starting with "Ø" are visible while dragging.
2. Release the mouse.
   - Expect: a "New bed" panel opens with **Name**, **Sunlight hours** and **Diameter**, and no **Width** or **Length** field; Diameter is filled in.
3. Type "Round Herbs" in **Name**, set **Diameter** to "4 ft", and press **Save**.
   - Expect: the panel closes and "Round Herbs" is drawn on the canvas.
   - Expect: the garden's beds read back through the API contain exactly one bed named "Round Herbs", shape "circle", with radius about 0.6096 m.

## Not covered
- Snapping of the drawn diameter in metric units, and editing an existing circle bed.
