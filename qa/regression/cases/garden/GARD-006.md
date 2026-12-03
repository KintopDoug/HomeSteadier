---
id: GARD-006
title: When saving the unit system fails, the garden shows an error and switches back
area: garden
tags: [garden, units, negative]
priority: P2
---

## Preconditions
- A signed-in user who is the Admin of one farm, with Imperial selected.
- Saving the unit system is made to fail with a server error (the browser intercepts the save request).

## Steps
1. On Home, choose **Garden Assistant**.
   - Expect: **Imperial** is selected.
2. Press **Metric**.
   - Expect: an error message is shown on the page.
   - Expect: **Imperial** is selected again and **Metric** is not.
   - Expect: the user's stored unit system is not "metric" (checked through the API).
