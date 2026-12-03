---
id: GARD-008
title: Cancel in the new-bed panel discards the drawn bed
area: garden
tags: [garden, draw, negative]
priority: P2
---

## Preconditions
- A signed-in user who is the Admin of one farm that has no beds.

## Steps
1. On Home, choose **Garden Assistant**, press **Rectangle**, drag on the canvas and release.
   - Expect: the "New bed" panel is visible.
2. Type "Discarded Bed" in **Name** and press **Cancel**.
   - Expect: the panel is gone and the canvas says "This garden has no beds yet. Draw your first bed to get started."
   - Expect: the garden's beds read back through the API are an empty list.
