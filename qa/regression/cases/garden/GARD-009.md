---
id: GARD-009
title: Escape cancels a drawing in progress and an unsaved draft
area: garden
tags: [garden, draw, negative]
priority: P2
---

## Preconditions
- A signed-in user who is the Admin of one farm that has no beds.

## Steps
1. On Home, choose **Garden Assistant**, press **Rectangle**, press and drag on the canvas without releasing, then press Esc.
   - Expect: the preview and size label disappear and no "New bed" panel appears.
2. Release the mouse, then drag again and release so the "New bed" panel opens, and press Esc.
   - Expect: the panel is gone and the canvas says "This garden has no beds yet. Draw your first bed to get started."
   - Expect: the garden's beds read back through the API are an empty list.
