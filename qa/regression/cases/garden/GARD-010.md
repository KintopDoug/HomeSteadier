---
id: GARD-010
title: A new bed cannot be saved without a name
area: garden
tags: [garden, draw, negative]
priority: P2
---

## Preconditions
- A signed-in user who is the Admin of one farm that has no beds.

## Steps
1. On Home, choose **Garden Assistant**, press **Rectangle**, drag on the canvas and release.
   - Expect: the "New bed" panel is visible.
2. Clear the prefilled **Name** so it is empty and press **Save**.
   - Expect: the message "Name is required." shows and the panel stays open.
   - Expect: the garden's beds read back through the API are an empty list.
