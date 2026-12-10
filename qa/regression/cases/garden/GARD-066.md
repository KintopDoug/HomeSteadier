---
id: GARD-066
title: Dragging a ruler's rotation handle turns the ruler about its centre, and Shift locks it vertical
area: garden
tags: [garden, ruler, handles, rotate]
priority: P2
---

## Preconditions
- A signed-in user who is the Admin of one farm with an empty garden.

## Steps
1. On Home, choose **Garden Assistant**, press **Ruler** in the Tool group, and draw a horizontal ruler. Note its length label and the position of the "Move ruler" handle.
   - Expect: one ruler with a length label is visible.
2. Drag the "Rotate ruler" handle down and to the right of the "Move ruler" handle and release.
   - Expect: the ruler's two end handles no longer share the same height.
   - Expect: the length label is unchanged and the "Move ruler" handle has not moved.
3. Hold Shift and drag the "Rotate ruler" handle to a point right of the "Move ruler" handle and slightly below its height, then release.
   - Expect: the two end handles have the same horizontal position (exactly vertical).
   - Expect: the length label is unchanged.

## Not covered
- 45° lock and Esc cancel.
