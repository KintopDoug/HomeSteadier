---
id: GARD-001
title: A farm with no beds shows a prompt to draw the first bed
area: garden
tags: [garden, empty]
priority: P2
---

## Preconditions
- A signed-in user who is the Admin of one farm that has no beds.

## Steps
1. On Home, choose **Garden Assistant**.
   - Expect: the app opens /garden, and the heading reads "<farm name> garden".
   - Expect: the canvas says "This garden has no beds yet. Draw your first bed to get started."
2. Look at the toolbar.
   - Expect: **Zoom to bed** is disabled.

## Not covered
- Drawing a bed (not part of the canvas story).
