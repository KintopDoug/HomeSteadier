---
id: FARM-004
title: A farm's last admin cannot be removed
area: farms
tags: [farms, members, negative]
priority: P1
---

## Preconditions
- A signed-in user who is the Admin of exactly one farm, and its only member.

## Steps
1. Open the user menu and choose **Farm Members**.
   - Expect: the members table lists the user's row.
2. Press **Remove** on the user's own row.
   - Expect: a dialog titled "Remove member?" asks to remove the user from the farm.
3. Confirm by pressing **Remove** in the dialog.
   - Expect: an alert says "A farm must keep at least one admin."
   - Expect: the user's row is still listed with the role "Admin".
   - Expect: the farm's members read back through the API still list the user as an Admin.
4. Try to demote the user through the API (`PUT /api/Farm/{id}/members/{userId}` with a non-admin role).
   - Expect: the API answers 409 and the user is still an Admin.

## Not covered
- Removing or demoting an admin when another admin exists (needs a second member).
