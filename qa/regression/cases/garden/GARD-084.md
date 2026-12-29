---
id: GARD-084
title: Ctrl+V does nothing when nothing was copied, or while typing in a text field
area: garden
tags: [garden, copy, keyboard, negative]
priority: P2
---

## Preconditions
- A signed-in user who is the Admin of one farm with one rectangle bed named "Alpha Bed".

## Steps
1. On Home, choose **Garden Assistant**, click Alpha Bed and press Ctrl+V without copying first.
   - Expect: the beds read back through the API still list only "Alpha Bed".
2. Press Ctrl+C, click into the **Name** field and press Ctrl+V.
   - Expect: the beds read back through the API still list only "Alpha Bed".
3. Click Alpha Bed on the canvas and press Ctrl+V.
   - Expect: the beds read back through the API list "Alpha Bed" and "Alpha Bed (copy)", so the earlier copy was kept.
