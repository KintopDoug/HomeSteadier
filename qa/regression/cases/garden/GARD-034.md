---
id: GARD-034
title: A single finger dragging with the Rectangle tool draws a bed on a touch screen
area: garden
tags: [garden, draw, touch, mobile]
priority: P1
---

## Preconditions
- A signed-in user who is the Admin of one farm that has no beds, using a touch screen.

## Steps
1. On Home, choose **Garden Assistant**, press **Rectangle** in the toolbar, and put one finger on the canvas and drag without lifting.
   - Expect: a dashed preview rectangle and a size label reading "<width> × <length>" are visible while dragging.
2. Lift the finger.
   - Expect: a "New bed" panel opens with **Name**, **Width** and **Length**; Width and Length are filled in.
3. Type "Touch Bed" in **Name** and press **Save**.
   - Expect: the panel closes.
   - Expect: the garden's beds read back through the API contain exactly one bed named "Touch Bed", shape "rectangle".

## Not covered
- Two-finger pinch and pan, and real devices (touch is simulated with synthetic touch events).
