---
id: GARD-081
title: Pressing Ctrl+V again pastes another copy one grid step further along
area: garden
tags: [garden, copy, keyboard]
priority: P2
---

## Preconditions
- A signed-in user who is the Admin of one farm with one rectangle bed named "Alpha Bed" that is 3 m wide and 2 m long.

## Steps
1. On Home, choose **Garden Assistant**, click Alpha Bed, then press Ctrl+C and Ctrl+V.
   - Expect: the beds read back through the API list a second bed named "Alpha Bed (copy)" one foot (0.3048 m) right of and below the original.
2. Press Ctrl+V again.
   - Expect: the beds read back through the API list three beds, and the newest "Alpha Bed (copy)" is two feet (0.6096 m) right of and below the original.
