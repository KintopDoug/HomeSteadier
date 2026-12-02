---
id: FARM-006
title: A user who is not a farm admin cannot edit a farm
area: farms
tags: [farms, negative]
priority: P1
---

## Preconditions
- Farm A with an Admin user.
- A second, signed-in user who has no farm and is not a member of farm A.

## Steps
1. Sign in as the user with no farm and go directly to `/edit-farm`.
   - Expect: the heading "Edit Farm" and an alert "Only a farm admin can edit the farm." are shown, and no **Save Changes** button.
2. As that user, call the farm update API for farm A.
   - Expect: the call answers 403.
   - Expect: farm A's name is unchanged (checked through the API as farm A's admin).
3. Call the farm update API for farm A with no sign-in.
   - Expect: the call answers 401.
