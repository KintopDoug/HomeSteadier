---
id: GARD-022
title: Scrolling the mouse wheel over the garden zooms it without scrolling the page
area: garden
tags: [garden, zoom, wheel]
priority: P2
---

## Preconditions
- A signed-in user who is the Admin of one farm whose garden has one rectangle bed, created through the API.

## Steps
1. On Home, choose **Garden Assistant**, and note the zoom level shown in the toolbar.
2. Scroll the mouse wheel up over the middle of the garden canvas.
   - Expect: the zoom level is larger than the level noted in step 1.
   - Expect: the page itself has not scrolled (the window's vertical scroll position is still 0).
3. Scroll the mouse wheel down over the canvas twice.
   - Expect: the zoom level is smaller than the level after step 2.

## Not covered
- Trackpad pinch zoom and the minimum and maximum limits.
