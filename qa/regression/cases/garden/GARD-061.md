---
id: GARD-061
title: Rulers are temporary: they are not saved and are gone after a reload
area: garden
tags: [garden, ruler, persistence]
priority: P2
---

## Preconditions
- A signed-in user who is the Admin of one farm with an empty garden.

## Steps
1. On Home, choose **Garden Assistant**, press **Ruler**, and draw a ruler.
   - Expect: a ruler with a length label is visible.
   - Expect: the page made no POST, PUT, PATCH or DELETE request to the API while drawing it.
   - Expect: **Undo** and **Redo** are both disabled.
2. Reload the page.
   - Expect: no rulers are drawn and **Clear rulers** is disabled.

## Not covered
- Browser storage inspection.
