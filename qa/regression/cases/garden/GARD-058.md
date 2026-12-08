---
id: GARD-058
title: A ruler can be removed on its own and Clear rulers removes all of them
area: garden
tags: [garden, ruler, delete]
priority: P2
---

## Preconditions
- A signed-in user who is the Admin of one farm with an empty garden.

## Steps
1. On Home, choose **Garden Assistant**, press **Ruler**, and draw three separate rulers.
   - Expect: three rulers are visible, each with a length label.
2. Press the **Remove ruler** control on the second ruler.
   - Expect: two rulers remain and the other two keep their labels.
3. Press **Clear rulers**.
   - Expect: no rulers remain and **Clear rulers** is disabled.

## Not covered
- Clearing on leaving the garden page or switching farm.
