---
id: GARD-016
title: Overlapping beds are highlighted and warned about, and moving into an overlap is allowed
area: garden
tags: [garden, overlap]
priority: P1
---

## Preconditions
- A signed-in user who is the Admin of one farm whose garden has three rectangle beds created through the API: "Alpha Bed" and "Bravo Bed", which overlap each other, and "Charlie Bed", which is clear of both and sits directly below Alpha Bed.

## Steps
1. On Home, choose **Garden Assistant** and click Alpha Bed.
   - Expect: the details panel shows the warning "Overlaps Bravo Bed."
   - Expect: Alpha Bed and Bravo Bed are drawn red and Charlie Bed is not.
2. Click Charlie Bed.
   - Expect: the details panel shows no overlap warning.
3. With Charlie Bed selected, press the Up arrow key 12 times (it passes through Alpha Bed).
   - Expect: the move is not blocked: the details panel shows an overlap warning that names Alpha Bed (it also names Bravo Bed, which is in the way) and "Saved", and Charlie Bed is drawn red.
   - Expect: Charlie Bed's saved Y position read back through the API is smaller than before.

## Not covered
- Overlap between other shape pairs and rotated beds (covered by the PR's unit tests, `overlap.test.ts`).
