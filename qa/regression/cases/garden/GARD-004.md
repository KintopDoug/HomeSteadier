---
id: GARD-004
title: Holding Space and dragging pans the garden, a plain drag does not
area: garden
tags: [garden, pan]
priority: P2
---

## Preconditions
- A signed-in user who is the Admin of one farm whose garden has one rectangle bed, created through the API.

## Steps
1. On Home, choose **Garden Assistant**, and drag on an empty part of the canvas with the left mouse button only.
   - Expect: the bed has not moved.
2. Hold the Space key and drag on the canvas about 100 px to the right and 40 px down.
   - Expect: the bed has moved right and down by about the drag distance.

## Not covered
- Middle-button drag and touch panning (the Playwright helpers can't drive multi-touch).
