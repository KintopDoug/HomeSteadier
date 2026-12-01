---
id: FARM-001
title: A farm admin can rename their farm
area: farms
tags: [smoke, farms]
priority: P1
---

## Preconditions
- A signed-in user who is the Admin of exactly one farm.

## Steps
1. Open the user menu (the avatar in the header) and choose **Edit Farm**.
   - Expect: the "Edit Farm" form opens with the farm's current name filled in.
2. Change Farm Name to a new name and press **Save Changes**.
   - Expect: a message says "Farm details saved."
   - Expect: the farm's stored name has changed (checked through the API).
3. Go to Home.
   - Expect: the welcome heading names the farm by its new name.
