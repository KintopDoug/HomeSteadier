---
id: GARD-048
title: Ctrl+Z undoes and Ctrl+Shift+Z or Ctrl+Y redoes
area: garden
tags: [garden, undo, keyboard]
priority: P2
---

## Preconditions
- A signed-in user who is the Admin of one farm with one rectangle bed named "Alpha Bed".

## Steps
1. On Home, choose **Garden Assistant**, click Alpha Bed, replace the **Name** with "Herbs", press Enter, then click empty canvas.
   - Expect: the beds read back through the API contain "Herbs".
2. Press Ctrl+Z.
   - Expect: the beds read back through the API contain "Alpha Bed".
3. Press Ctrl+Shift+Z.
   - Expect: the beds read back through the API contain "Herbs".
4. Press Ctrl+Z, then Ctrl+Y.
   - Expect: the beds read back through the API contain "Herbs" again.

## Not covered
- The Cmd key on macOS.
