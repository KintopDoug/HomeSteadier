---
id: GARD-065
title: Dragging a ruler's centre handle moves the whole ruler without changing its length
area: garden
tags: [garden, ruler, handles, move]
priority: P2
---

## Preconditions
- A signed-in user who is the Admin of one farm with an empty garden.

## Steps
1. On Home, choose **Garden Assistant**, press **Ruler** in the Tool group, and draw a ruler. Note its length label.
   - Expect: one ruler with a length label is visible.
2. Drag the "Move ruler" handle down and to the right, then release.
   - Expect: both the "Move ruler start" and "Move ruler end" handles have moved down by the same amount.
   - Expect: the length label is unchanged and there is still one ruler.

## Not covered
- Shift angle lock while moving.
