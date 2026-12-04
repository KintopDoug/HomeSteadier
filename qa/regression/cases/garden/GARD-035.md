---
id: GARD-035
title: A single finger dragging with the Circle tool draws a circular bed on a touch screen
area: garden
tags: [garden, draw, circle, touch, mobile]
priority: P1
---

## Preconditions
- A signed-in user who is the Admin of one farm that has no beds, using a touch screen.

## Steps
1. On Home, choose **Garden Assistant**, press **Circle** in the toolbar, and put one finger on the canvas and drag outward without lifting.
   - Expect: a dashed preview circle and a size label starting with "Ø" are visible while dragging.
2. Lift the finger.
   - Expect: a "New bed" panel opens with a **Diameter** field that is filled in.
3. Type "Touch Round" in **Name** and press **Save**.
   - Expect: the panel closes.
   - Expect: the garden's beds read back through the API contain exactly one bed named "Touch Round", shape "circle".

## Not covered
- Two-finger pinch and pan, and real devices (touch is simulated with synthetic touch events).
