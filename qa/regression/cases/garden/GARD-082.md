---
id: GARD-082
title: A pasted bed carries copies of the original's planting areas
area: garden
tags: [garden, copy, plantings]
priority: P1
---

## Preconditions
- A signed-in user who is the Admin of one farm with one rectangle bed named "Alpha Bed" that is 4 m wide and 3 m long, with one "Tomato" planting area 3 m wide and 2 m long.

## Steps
1. On Home, choose **Garden Assistant** and click Alpha Bed.
   - Expect: the planting list shows one "Tomato" row.
2. Press Ctrl+C, then Ctrl+V.
   - Expect: the copy is selected and its planting list shows one "Tomato" row.
   - Expect: the beds read back through the API list one "Tomato" planting area, 3 wide and 2 long, on each of Alpha Bed and Alpha Bed (copy).
