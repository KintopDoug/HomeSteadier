---
id: GARD-045
title: Undo and Redo revert and reapply a bed rename, and the toolbar buttons show what is available
area: garden
tags: [garden, undo, details]
priority: P1
---

## Preconditions
- A signed-in user who is the Admin of one farm with one rectangle bed named "Alpha Bed".

## Steps
1. On Home, choose **Garden Assistant**.
   - Expect: the **Undo** and **Redo** toolbar buttons are both disabled.
2. Click Alpha Bed, replace the **Name** with "Herbs" and press Enter.
   - Expect: the beds read back through the API contain "Herbs".
   - Expect: **Undo** is enabled and **Redo** is disabled.
3. Press **Undo**.
   - Expect: Alpha Bed is drawn again and the beds read back through the API contain "Alpha Bed" and no "Herbs".
   - Expect: **Undo** is disabled and **Redo** is enabled.
4. Press **Redo**.
   - Expect: the beds read back through the API contain "Herbs" and no "Alpha Bed".
   - Expect: **Undo** is enabled and **Redo** is disabled.

## Not covered
- Undoing moves, rotations, resizes and polygon reshapes, the 50-step limit and history being cleared on reload (covered by the PR's unit tests).
