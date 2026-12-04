---
id: GARD-021
title: The rotation handle rotates a selected bed while the Circle tool is active
area: garden
tags: [garden, rotate, draw]
priority: P2
---

## Preconditions
- A signed-in user who is the Admin of one farm whose garden has one rectangle bed "Alpha Bed" (3 m × 1.5 m) at rotation 0, created through the API.

## Steps
1. On Home, choose **Garden Assistant**, click Alpha Bed, then press **Circle** in the toolbar.
   - Expect: Alpha Bed is still selected and the **Rotate bed** handle is visible.
2. Drag the **Rotate bed** handle to the right of the bed's centre (90° clockwise from straight up) and release.
   - Expect: the details panel shows "Rotation: 90°" and "Saved", and there is no "New bed" panel.
   - Expect: the bed's rotation read back through the API is 90, and the garden still has exactly one bed.

## Not covered
- Free rotation with Shift (see GARD-015).
