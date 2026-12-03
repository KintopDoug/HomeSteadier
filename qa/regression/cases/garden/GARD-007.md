---
id: GARD-007
title: Dragging with the Rectangle tool and saving creates a bed
area: garden
tags: [garden, draw, smoke]
priority: P1
---

## Preconditions
- A signed-in user who is the Admin of one farm that has no beds.

## Steps
1. On Home, choose **Garden Assistant**, press **Rectangle** in the toolbar, and press and drag on the canvas without releasing.
   - Expect: a dashed preview rectangle and a size label reading "<width> × <length>" are visible while dragging.
2. Release the mouse.
   - Expect: a "New bed" panel opens with **Name**, **Sunlight hours**, **Width**, **Length**, **Cancel** and **Save**; Width and Length are filled in.
3. Type "Tomato Bed" in **Name**, set **Width** to "7 ft", and press **Save**.
   - Expect: the panel closes and "Tomato Bed" is drawn on the canvas.
   - Expect: the garden's beds read back through the API contain exactly one bed named "Tomato Bed", shape "rectangle", sunlight 6, and width about 2.1336 m.

## Not covered
- Touch and pen input (the Playwright helpers can't produce real pointer ids).
