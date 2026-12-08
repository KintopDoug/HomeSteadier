---
id: GARD-057
title: A ruler's length label follows the Imperial or Metric setting
area: garden
tags: [garden, ruler, units]
priority: P2
---

## Preconditions
- A signed-in user who is the Admin of one farm (Imperial units) with an empty garden, who has drawn one ruler with the Ruler tool.

## Steps
1. On Home, choose **Garden Assistant**, press **Ruler**, and drag a ruler on the canvas.
   - Expect: the ruler's length label is in feet and inches (it contains `'`).
2. In the Units group, press **Metric**.
   - Expect: the same ruler's label now ends in " m".
3. Press **Imperial**.
   - Expect: the label is again in feet and inches, equal to its first value.

## Not covered
- Exact conversion maths (covered by unit tests).
