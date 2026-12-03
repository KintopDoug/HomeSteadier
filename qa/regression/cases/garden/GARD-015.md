---
id: GARD-015
title: The rotation handle turns a bed in 15 degree steps, or freely while holding Shift
area: garden
tags: [garden, rotate]
priority: P2
---

## Preconditions
- A signed-in user who is the Admin of one farm whose garden has one rectangle bed "Alpha Bed" (3 m × 1.5 m) at rotation 0, created through the API.

## Steps
1. On Home, choose **Garden Assistant** and click Alpha Bed.
   - Expect: Alpha Bed is selected, the details panel shows "Rotation: 0°" and the **Rotate bed** handle is visible.
2. Drag the **Rotate bed** handle to a point about 100° round the bed's centre (measured clockwise from straight up) and release.
   - Expect: the details panel shows "Rotation: 105°" and shows "Saved".
   - Expect: the bed's rotation read back through the API is 105.
3. Hold Shift and drag the **Rotate bed** handle to the same point at about 100°, then release.
   - Expect: the rotation read back through the API is within 2° of 100 and is not 105.
