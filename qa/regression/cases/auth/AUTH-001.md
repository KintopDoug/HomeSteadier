---
id: AUTH-001
title: A new visitor can create an account
area: auth
tags: [smoke, auth, signup]
priority: P0
---

## Preconditions
- The visitor is signed out and has never registered.

## Steps
1. Open the sign-up page (`/register`).
   - Expect: the page is titled "Create Your Account".
2. Fill in Email, Password, First Name and Last Name with new details, then press **Sign Up**.
   - Expect: you land on Home, which offers to create your first farm ("Create Your Farm").
   - Expect: the header shows your email address and a **Sign Out** button.
