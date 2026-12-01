---
id: FARM-002
title: A user with two farms can choose and switch between them
area: farms
tags: [farms, switcher]
priority: P2
---

## Preconditions
- A user who is the Admin of two farms, "first" and "second".

## Steps
1. Sign in.
   - Expect: Home asks you to "Choose a Farm" and shows both farms.
2. Choose the first farm.
   - Expect: Home welcomes you and names the first farm.
3. Open the farm switcher in the header (it shows the first farm's name) and choose the second farm.
   - Expect: Home now names the second farm, and so does the switcher.
