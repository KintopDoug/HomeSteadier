---
id: GARD-029
title: A new bed's name is prefilled as Bed #N and can be saved without typing
area: garden
tags: [garden, draw, naming]
priority: P2
---

## Preconditions
- A signed-in user who is the Admin of one farm that has no beds.

## Steps
1. On Home, choose **Garden Assistant**, press **Rectangle**, drag on the canvas and release.
   - Expect: the "New bed" panel is visible and **Name** is filled in with "Bed #1".
2. Without changing **Name**, press **Save**.
   - Expect: the panel closes and "Bed #1" is drawn on the canvas.
   - Expect: the garden's beds read back through the API contain exactly one bed named "Bed #1".
3. Drag on an empty part of the canvas, away from the saved bed, and release.
   - Expect: the "New bed" panel is visible and **Name** is filled in with "Bed #2".

## Not covered
- The numbering with gaps, with deleted beds and with non-numbered names: these are covered by view-model unit tests, and a bed can't be seeded through the API with the fixtures.
