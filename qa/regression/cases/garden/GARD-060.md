---
id: GARD-060
title: Drawing a ruler across a bed does not select or move the bed
area: garden
tags: [garden, ruler, selection]
priority: P1
---

## Preconditions
- A signed-in user who is the Admin of one farm whose garden has a rectangle bed "Alpha Bed" (3 m × 1.5 m at 0, 0), created through the API.

## Steps
1. On Home, choose **Garden Assistant**, press **Ruler**, then press in the middle of Alpha Bed and drag across it.
   - Expect: a ruler with a length label is drawn.
   - Expect: Alpha Bed is not selected (no details panel is shown).
   - Expect: the bed read back through the API still has position 0, 0.
2. Press **Select** and click Alpha Bed beside the ruler line.
   - Expect: Alpha Bed's details panel opens and the ruler is still drawn.

## Not covered
- Snap marker near a bed edge (visual).
