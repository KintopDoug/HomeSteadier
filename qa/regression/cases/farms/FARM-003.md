---
id: FARM-003
title: A farm admin can see the farm's members with name, email and role
area: farms
tags: [farms, members]
priority: P1
---

## Preconditions
- A signed-in user who is the Admin of exactly one farm, and its only member.

## Steps
1. Open the user menu (the avatar in the header) and choose **Farm Members**.
   - Expect: the page opens at `/farm-members` with the heading "<farm name> members".
   - Expect: the table has the columns Name, Email and Role.
   - Expect: one row shows the user's full name, their email, and the role "Admin", with a **Remove** button.
   - Expect: the farm's members read back through the API (`GET /api/Farm/{id}/members`) list the same user with the same email.

## Not covered
- Changing or removing *another* member: a second member can only join through an emailed invitation token.
