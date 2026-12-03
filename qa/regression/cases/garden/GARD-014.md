---
id: GARD-014
title: Arrow keys nudge the selected bed by one snap step
area: garden
tags: [garden, move, keyboard]
priority: P2
---

## Preconditions
- A signed-in user who is the Admin of one farm (Imperial units) whose garden has one rectangle bed "Alpha Bed" at position (0, 0), created through the API.

## Steps
1. On Home, choose **Garden Assistant** and click Alpha Bed.
   - Expect: Alpha Bed is selected.
2. Press the Right arrow key, then the Down arrow key.
   - Expect: the details panel shows "Saved".
   - Expect: the bed read back through the API is at X = 0.152 and Y = 0.152 (one 6 inch step each; the API keeps three decimals).
3. Press **Metric**, click Alpha Bed again and press the Up arrow key.
   - Expect: the bed read back through the API has Y = 0.1 (one 10 cm step up from 0.152, on the 10 cm grid).
