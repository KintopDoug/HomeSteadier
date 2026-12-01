---
id: AUTH-003
title: Signing in with the wrong password is refused
area: auth
tags: [auth, negative]
priority: P1
---

## Preconditions
- A registered user.

## Steps
1. Open the sign-in page, enter the user's email with a wrong password, and press **Sign In**.
   - Expect: an error says "Invalid email or password."
   - Expect: you stay on the sign-in page.
2. Correct the password and press **Sign In** again.
   - Expect: you land on Home.
