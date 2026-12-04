---
id: GARD-030
title: Deleting a bed asks for confirmation and removes it only when confirmed
area: garden
tags: [garden, delete]
priority: P1
---

## Preconditions
- A signed-in user who is the Admin of one farm with one rectangle bed named "Alpha Bed".

## Steps
1. On Home, choose **Garden Assistant**, click Alpha Bed, and press **Delete bed** in the details panel.
   - Expect: a dialog titled "Delete Alpha Bed?" opens.
2. Press **Cancel**.
   - Expect: the dialog closes and Alpha Bed is still drawn.
   - Expect: the garden's beds read back through the API still contain Alpha Bed.
3. Press **Delete bed** again, then press **Delete** in the dialog.
   - Expect: the dialog closes and Alpha Bed is no longer drawn.
   - Expect: the garden's beds read back through the API are empty.

## Not covered
- A failing delete request, and the removal of crop links (a backend behaviour).
