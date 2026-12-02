---
id: GARD-002
title: The garden draws each bed and clicking a bed selects it
area: garden
tags: [garden, smoke, selection]
priority: P1
---

## Preconditions
- A signed-in user who is the Admin of one farm whose garden has two beds, created through the API: a rectangle bed "Rect Bed" and a circle bed "Round Bed", at different positions.

## Steps
1. On Home, choose **Garden Assistant**.
   - Expect: the heading reads "<farm name> garden", and the empty-garden prompt is not shown.
   - Expect: "Rect Bed" is drawn as a rectangle and "Round Bed" as a circle, and neither is selected.
   - Expect: **Zoom to bed** is disabled.
2. Click the round bed.
   - Expect: the round bed is marked selected and the rectangle bed is not.
   - Expect: **Zoom to bed** is enabled.
3. Click an empty part of the canvas.
   - Expect: neither bed is selected, and **Zoom to bed** is disabled again.

## Not covered
- Polygon beds and rotation (checked visually in per-PR QA, not asserted here).
