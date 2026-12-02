---
id: GARD-003
title: The garden toolbar zooms in and out and shows the zoom level
area: garden
tags: [garden, zoom]
priority: P2
---

## Preconditions
- A signed-in user who is the Admin of one farm whose garden has one rectangle bed, created through the API.

## Steps
1. On Home, choose **Garden Assistant**, and note the zoom level shown in the toolbar.
2. Press **Zoom in**.
   - Expect: the zoom level is larger than before.
3. Press **Zoom out** twice.
   - Expect: the zoom level is smaller than the level noted in step 1.
4. Press **Zoom in** several times, then **Fit garden**.
   - Expect: the zoom level returns to the level noted in step 1.

## Not covered
- Wheel and pinch zoom, and the minimum and maximum limits.
