---
id: GARD-005
title: The garden toolbar switches between Imperial and Metric and the choice survives a reload
area: garden
tags: [garden, units]
priority: P2
---

## Preconditions
- A signed-in user who is the Admin of one farm, and who has never chosen a unit system.

## Steps
1. On Home, choose **Garden Assistant**.
   - Expect: in the toolbar's "Units" group, **Imperial** is selected and **Metric** is not.
   - Expect: the scale bar label is in feet or inches (for example "3 ft").
2. Press **Metric**.
   - Expect: **Metric** is selected and **Imperial** is not.
   - Expect: the scale bar label is in metres or centimetres (for example "2 m").
   - Expect: the user's stored unit system is "metric" (checked through the API).
3. Reload the page.
   - Expect: **Metric** is still selected, and the scale bar is still in metres or centimetres.
4. Press **Imperial**.
   - Expect: **Imperial** is selected and the scale bar is in feet or inches again.

## Not covered
- Formatting and snap steps (no garden input uses them yet), and how the unit applies to beds.
