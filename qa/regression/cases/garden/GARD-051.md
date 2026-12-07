---
id: GARD-051
title: A polygon bed's name is drawn inside the shape, not at the corner or in a notch
area: garden
tags: [garden, polygon, label]
priority: P2
---

## Preconditions
- A signed-in user who is the Admin of one farm that has no beds.

## Steps
1. On Home, choose **Garden Assistant**, press **Polygon** in the toolbar, click the six corners of an L (an upright arm on the left and a wide arm along the bottom, leaving an empty notch at the upper right) and press Enter.
   - Expect: a "New bed" panel opens.
2. Type "Lbed" in **Name** and press **Save**.
   - Expect: the panel closes and the name "Lbed" is drawn on the canvas.
   - Expect: the centre of the "Lbed" text lies on the L-shaped bed (inside the upright arm or the bottom arm), not in the empty notch.
   - Expect: the centre of the "Lbed" text is not at the top-left corner of the bed's bounding box.

## Not covered
- Names on rotated, resized or reshaped beds, and very thin shapes (the maths is covered by the `labelPoint.test.ts` unit test).
- Rectangle and circle names, whose centred placement is unchanged.
