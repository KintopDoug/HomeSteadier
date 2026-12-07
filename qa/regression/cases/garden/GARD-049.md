---
id: GARD-049
title: Ctrl+Z is ignored while typing in a text field
area: garden
tags: [garden, undo, keyboard, negative]
priority: P2
---

## Preconditions
- A signed-in user who is the Admin of one farm with one rectangle bed named "Alpha Bed".

## Steps
1. On Home, choose **Garden Assistant**, click Alpha Bed, replace the **Name** with "Herbs" and press Enter.
   - Expect: the beds read back through the API contain "Herbs".
2. Click into the **Name** field and press Ctrl+Z.
   - Expect: the beds read back through the API still contain "Herbs" and no "Alpha Bed".
   - Expect: **Undo** is still enabled.
