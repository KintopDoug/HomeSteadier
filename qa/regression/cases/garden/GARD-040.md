---
id: GARD-040
title: The Grid setting survives a reload
area: garden
tags: [garden, grid]
priority: P2
---

## Preconditions
- A signed-in user who is the Admin of one farm whose garden has a rectangle bed "Alpha Bed" (3 m × 1.5 m), created through the API.

## Steps
1. On Home, choose **Garden Assistant**, then press **Grid** to turn it off.
   - Expect: the **Grid** button is not pressed and Alpha Bed has no grid lines.
2. Reload the page.
   - Expect: the **Grid** button is still not pressed and Alpha Bed still has no grid lines.
3. Press **Grid** to turn it on, then reload the page.
   - Expect: the **Grid** button is pressed and Alpha Bed has grid lines.
