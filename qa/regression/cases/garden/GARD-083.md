---
id: GARD-083
title: Undo removes a pasted bed and its plantings in one step, and Redo brings both back
area: garden
tags: [garden, copy, undo]
priority: P1
---

## Preconditions
- A signed-in user who is the Admin of one farm with one rectangle bed named "Alpha Bed" that is 4 m wide and 3 m long, with one "Tomato" planting area.

## Steps
1. On Home, choose **Garden Assistant**, click Alpha Bed, then press Ctrl+C and Ctrl+V.
   - Expect: the beds read back through the API list "Alpha Bed" and "Alpha Bed (copy)", each with one "Tomato" planting area.
2. Press Ctrl+Z.
   - Expect: the beds read back through the API list only "Alpha Bed", still with its "Tomato" planting area.
3. Press Ctrl+Shift+Z.
   - Expect: the beds read back through the API list "Alpha Bed" and "Alpha Bed (copy)" again, the copy with one "Tomato" planting area.
