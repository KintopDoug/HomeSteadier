---
id: GARD-056
title: Dragging with the Ruler tool draws a ruler with a live preview and length label, and the tool stays active
area: garden
tags: [garden, ruler, draw]
priority: P2
---

## Preconditions
- A signed-in user who is the Admin of one farm (set to Metric units) with an empty garden.

## Steps
1. On Home, choose **Garden Assistant**, press **Metric** in the Units group, and press **Ruler** in the Tool group.
   - Expect: the **Ruler** button is pressed and **Clear rulers** is disabled.
2. Press and drag on the canvas without releasing.
   - Expect: a dashed ruler preview with a length label such as "4.93 m" (a number followed by " m") is visible.
3. Release the mouse.
   - Expect: the preview is gone and one finished ruler with a length label in metres remains.
   - Expect: **Ruler** is still pressed and **Clear rulers** is enabled.
4. Draw a second ruler twice as long as the first.
   - Expect: its length label reads twice the first label's value.

## Not covered
- Touch and pen input and two-finger cancel (multi-touch can't be produced reliably).
- Tick spacing at different zoom levels (pixel-level; covered by unit tests).
