---
id: GARD-054
title: Pressing Delete with a bed selected asks to delete it and removes it only when confirmed
area: garden
tags: [garden, delete, keyboard]
priority: P1
---

## Preconditions
- A signed-in user who is the Admin of one farm with one rectangle bed named "Alpha Bed".

## Steps
1. On Home, choose **Garden Assistant**, click Alpha Bed, and press the Delete key.
   - Expect: a dialog titled "Delete Alpha Bed?" opens.
   - Expect: the garden's beds read back through the API still contain Alpha Bed.
2. Press **Cancel**.
   - Expect: the dialog closes and Alpha Bed is still drawn.
3. Press the Delete key again, then press **Delete** in the dialog.
   - Expect: the dialog closes and Alpha Bed is no longer drawn.
   - Expect: the garden's beds read back through the API are empty.

## Not covered
- Delete with a polygon corner selected (see GARD-032), and a failing delete request.
