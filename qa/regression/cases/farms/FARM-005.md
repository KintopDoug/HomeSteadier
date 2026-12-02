---
id: FARM-005
title: A user who is not a farm admin cannot manage farm members
area: farms
tags: [farms, members, negative]
priority: P1
---

## Preconditions
- Farm A with an Admin user.
- A second, signed-in user who has no farm and is not a member of farm A.

## Steps
1. Sign in as the user with no farm and open the user menu (the avatar in the header).
   - Expect: the menu has no **Farm Members** item.
2. Go directly to `/farm-members`.
   - Expect: the heading "Farm Members" and an alert "Only a farm admin can manage members." are shown, and no members table.
3. As that user, call the members API for farm A (list, change role, remove).
   - Expect: each call answers 403.
   - Expect: farm A's admin still lists themselves as its only member (checked through the API).
