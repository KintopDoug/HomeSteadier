---
id: GARD-064
title: Dragging a ruler's end handle moves only that end and the length label updates
area: garden
tags: [garden, ruler, handles, resize]
priority: P1
---

## Preconditions
- A signed-in user who is the Admin of one farm with an empty garden.

## Steps
1. On Home, choose **Garden Assistant**, press **Ruler** in the Tool group, and draw a horizontal ruler. Note its length label.
   - Expect: one ruler with a length label is visible.
2. Press on the "Move ruler end" handle, drag it further to the right without releasing.
   - Expect: the length label is larger than before while the button is still held.
   - Expect: the "Move ruler start" handle has not moved.
3. Release the mouse.
   - Expect: the length label keeps the larger value, there is still one ruler, and the start handle is still where it was.

## Not covered
- Snapping to bed edges and the Shift angle lock while dragging an end.
