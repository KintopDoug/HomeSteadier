---
id: GARD-080
title: Ctrl+C then Ctrl+V pastes a selected copy of the bed, one grid step over, and it survives a reload
area: garden
tags: [garden, copy, keyboard, smoke]
priority: P1
---

## Preconditions
- A signed-in user who is the Admin of one farm with one rectangle bed named "Alpha Bed" that is 4 m wide and 3 m long, rotated 30 degrees, with 7 hours of sunlight.

## Steps
1. On Home, choose **Garden Assistant** and click Alpha Bed.
   - Expect: Alpha Bed is selected.
2. Press Ctrl+C, then Ctrl+V.
   - Expect: a bed named "Alpha Bed (copy)" is drawn and selected, and Alpha Bed is no longer selected.
   - Expect: the beds read back through the API list "Alpha Bed" and "Alpha Bed (copy)"; the copy is a rectangle 4 wide and 3 long, rotated 30 degrees, with 7 hours of sunlight, and sits one foot (0.3048 m) right of and below the original.
3. Reload the page (the garden stays open).
   - Expect: both "Alpha Bed" and "Alpha Bed (copy)" are drawn.

## Not covered
- Circle and polygon beds, and the Cmd key on macOS.
