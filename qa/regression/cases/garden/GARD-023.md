---
id: GARD-023
title: An arrow key with Alt held does not nudge the selected bed
area: garden
tags: [garden, move, keyboard, negative]
priority: P3
---

## Preconditions
- A signed-in user who is the Admin of one farm (Imperial units) whose garden has one rectangle bed "Alpha Bed" at position (0, 0), created through the API.

## Steps
1. On Home, choose **Garden Assistant** and click Alpha Bed.
   - Expect: Alpha Bed is selected.
2. Hold Alt and press the Right arrow key.
   - Expect: the details panel shows no "Saved" status.
   - Expect: the bed read back through the API is still at X = 0 and Y = 0.
3. Press the Right arrow key on its own.
   - Expect: the details panel shows "Saved".
   - Expect: the bed read back through the API is at X = 0.152 (one 6 inch step).
