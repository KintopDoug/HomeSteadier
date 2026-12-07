---
id: GARD-047
title: Undoing a delete brings the bed back, and the delete dialog warns that crop links are not restored
area: garden
tags: [garden, undo, delete]
priority: P1
---

## Preconditions
- A signed-in user who is the Admin of one farm with one rectangle bed named "Alpha Bed".

## Steps
1. On Home, choose **Garden Assistant**, click Alpha Bed and press **Delete bed**.
   - Expect: the dialog says "Undo can bring the bed back, but not its crop links."
2. Press **Delete** in the dialog.
   - Expect: Alpha Bed is no longer drawn and the beds read back through the API are empty.
3. Press **Undo**.
   - Expect: Alpha Bed is drawn again.
   - Expect: the beds read back through the API contain one bed named "Alpha Bed", rectangle, 3 wide and 1.5 long, sunlightHours 6.

## Not covered
- Restoring crop links (they are deliberately not restored).
