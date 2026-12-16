---
id: GARD-067
title: Searching crops lists matches, and picking one enables the Draw area buttons
area: garden
tags: [garden, plantings, crops]
priority: P1
---

## Preconditions
- A signed-in user who is the Admin of one farm with one rectangle bed named "Alpha Bed".

## Steps
1. On Home, choose **Garden Assistant** and click Alpha Bed.
   - Expect: the details panel has a "Plantings" section with the text "No planting areas yet".
   - Expect: **Draw rectangle** and **Draw polygon** are disabled and the panel says "Pick a crop to enable Draw area."
2. Type "tom" in **Search crops**.
   - Expect: a list option "Tomato" appears.
3. Choose the "Tomato" option.
   - Expect: **Search crops** shows "Tomato".
   - Expect: **Draw rectangle** and **Draw polygon** are enabled.

## Not covered
- The search debounce timing (covered by the PR's unit tests).
