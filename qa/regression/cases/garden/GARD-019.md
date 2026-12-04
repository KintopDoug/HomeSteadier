---
id: GARD-019
title: A Circle drag that does not move draws nothing
area: garden
tags: [garden, draw, circle, negative]
priority: P3
---

## Preconditions
- A signed-in user who is the Admin of one farm that has no beds.

## Steps
1. On Home, choose **Garden Assistant**, press **Circle**, then press and release on the canvas without moving.
   - Expect: no "New bed" panel appears.
2. Drag outward on the canvas and release.
   - Expect: the "New bed" panel opens, so the tool still works.

## Notes
- The smallest circle is one snap step across (6 in, or 10 cm), so a drag of a couple of pixels can already be a valid circle. Only a drag shorter than half a step is ignored.
