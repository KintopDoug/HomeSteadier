---
id: FARM-007
title: A user with a farm can create another farm from the user menu and becomes its admin
area: farms
tags: [farms, create]
priority: P1
---

## Preconditions
- A signed-in user who is the Admin of exactly one farm.
- The address lookup (Nominatim) is stubbed in the browser, so the case does not depend on an outside service.

## Steps
1. Open the user menu (the avatar in the header) and choose **Create Farm**.
   - Expect: the "Create Your Farm" form opens at `/create-farm`.
2. Fill in Farm Name and City.
   - Expect: a message says "Located:" followed by the stubbed place name.
3. Press **Create Farm**.
   - Expect: you land on Home, which welcomes you and names the new farm.
   - Expect: the farm switcher in the header shows the new farm.
   - Expect: the farms listed through the API include both farms, and the new one has the role "Admin".

## Not covered
- Real address lookup (outside service), and the form's validation messages.
- The intro text shown to users who have no farm yet.
