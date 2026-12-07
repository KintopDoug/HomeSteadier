---
id: GARD-050
title: An undo that cannot be applied is skipped with a message
area: garden
tags: [garden, undo, negative]
priority: P2
---

## Preconditions
- A signed-in user who is the Admin of one farm with one rectangle bed named "Alpha Bed".

## Steps
1. On Home, choose **Garden Assistant**, click Alpha Bed, replace the **Name** with "Herbs" and press Enter.
   - Expect: the beds read back through the API contain "Herbs".
2. Delete the bed through the API, then press **Undo**.
   - Expect: a message containing "Could not undo that step, so it was skipped" is shown.
   - Expect: **Undo** is disabled.
