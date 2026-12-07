---
id: GARD-046
title: Undo removes a newly drawn bed and Redo brings it back
area: garden
tags: [garden, undo, draw]
priority: P1
---

## Preconditions
- A signed-in user who is the Admin of one farm with no beds.

## Steps
1. On Home, choose **Garden Assistant**, pick **Rectangle**, drag on the canvas, name the bed "Tomato Bed" and press **Save**.
   - Expect: Tomato Bed is drawn and the beds read back through the API contain it.
2. Press **Undo**.
   - Expect: Tomato Bed is no longer drawn and the beds read back through the API are empty.
3. Press **Redo**.
   - Expect: Tomato Bed is drawn again and the beds read back through the API contain a bed named "Tomato Bed".

## Not covered
- Undoing circle and polygon creation.
