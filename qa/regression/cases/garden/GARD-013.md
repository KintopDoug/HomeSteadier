---
id: GARD-013
title: Dragging a bed moves it, snapped to the unit step, and the move is saved
area: garden
tags: [garden, move, smoke]
priority: P1
---

## Preconditions
- A signed-in user who is the Admin of one farm (Imperial units) whose garden has one rectangle bed "Alpha Bed" at position (0, 0), created through the API.

## Steps
1. On Home, choose **Garden Assistant** and click Alpha Bed.
   - Expect: Alpha Bed is selected.
2. Drag Alpha Bed from its centre 80 px to the right and 50 px down, then release.
   - Expect: the details panel shows "Saved".
   - Expect: the bed read back through the API has moved right and down, and both its X and Y positions are whole multiples of 6 inches (0.1524 m, allowing for the API keeping three decimals).
