---
id: GARD-063
title: A placed ruler shows end, move and rotation handles only while the Ruler tool is active
area: garden
tags: [garden, ruler, handles]
priority: P2
---

## Preconditions
- A signed-in user who is the Admin of one farm with an empty garden.

## Steps
1. On Home, choose **Garden Assistant**, press **Ruler** in the Tool group, and draw a ruler.
   - Expect: the handles "Move ruler start", "Move ruler end", "Move ruler" and "Rotate ruler" are visible.
2. Press **Select** in the Tool group.
   - Expect: none of those four handles is visible, and the ruler's length label still is.

## Not covered
- Touch-sized hit targets (pixel-level).
