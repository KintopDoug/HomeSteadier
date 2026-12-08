---
id: GARD-052
title: The Labels toggle shows and hides bed dimension labels, and it is on by default
area: garden
tags: [garden, dimensions, labels]
priority: P2
---

## Preconditions
- A signed-in user who is the Admin of one farm (Imperial units) whose garden has a rectangle bed "Alpha Bed" (3 m × 1.5 m), created through the API, and who has never touched the Labels toggle.

## Steps
1. On Home, choose **Garden Assistant**.
   - Expect: the toolbar's **Labels** button is pressed.
   - Expect: Alpha Bed's width label is visible.
2. Press **Labels**.
   - Expect: the **Labels** button is not pressed and Alpha Bed has no dimension labels.
   - Expect: Alpha Bed is still drawn and still named "Alpha Bed".
3. Click Alpha Bed.
   - Expect: the details panel reads `Dimensions: 9' 10" × 4' 11"` while the plan labels stay hidden.
4. Press **Labels** again.
   - Expect: the **Labels** button is pressed and Alpha Bed's width label is visible again.

## Not covered
- Label placement and polygon per-side labels (visual; polygon labels are not part of this change).
