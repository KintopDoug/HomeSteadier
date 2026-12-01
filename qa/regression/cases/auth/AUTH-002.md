---
id: AUTH-002
title: A registered user can sign in and sign out
area: auth
tags: [smoke, auth, session]
priority: P0
---

## Preconditions
- A registered user who owns one farm.

## Steps
1. Open the sign-in page (`/login`), enter the user's email and password, and press **Sign In**.
   - Expect: you land on Home, which welcomes you by first name and names your farm.
2. Press **Sign Out** in the header.
   - Expect: you are back on the sign-in page.
3. Go straight to `/home` without signing in again.
   - Expect: you are sent back to the sign-in page; Home is not shown.
