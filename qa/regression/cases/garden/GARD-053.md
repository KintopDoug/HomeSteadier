---
id: GARD-053
title: The Labels setting survives a reload
area: garden
tags: [garden, dimensions, labels]
priority: P2
---

## Preconditions
- A signed-in user who is the Admin of one farm whose garden has a rectangle bed "Alpha Bed" (3 m × 1.5 m), created through the API.

## Steps
1. On Home, choose **Garden Assistant**, then press **Labels** to turn it off.
   - Expect: the **Labels** button is not pressed and Alpha Bed has no dimension labels.
2. Reload the page.
   - Expect: the **Labels** button is still not pressed and Alpha Bed still has no dimension labels.
3. Press **Labels** to turn it on, then reload the page.
   - Expect: the **Labels** button is pressed and Alpha Bed's width label is visible.
