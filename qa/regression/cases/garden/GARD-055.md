---
id: GARD-055
title: Pressing Delete while typing in the Name field or holding Ctrl does not ask to delete the bed
area: garden
tags: [garden, delete, keyboard, negative]
priority: P2
---

## Preconditions
- A signed-in user who is the Admin of one farm with one rectangle bed named "Alpha Bed".

## Steps
1. On Home, choose **Garden Assistant**, click Alpha Bed, click into the **Name** field and press the Delete key.
   - Expect: no dialog opens.
2. Click Alpha Bed again to move focus out of the field, then press Delete while holding Ctrl.
   - Expect: no dialog opens.
   - Expect: the garden's beds read back through the API still contain Alpha Bed.
