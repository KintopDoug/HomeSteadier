---
id: FARM-007
title: A user who already has a farm can create another from the user menu and becomes its admin
area: farms
tags: [farms, create]
priority: P1
---

## Preconditions
- A signed-in user who is the Admin of exactly one farm.
- Address lookup (Nominatim) is replaced by a canned response, so the case does not depend on an outside service.

## Steps
1. Open the user menu (the avatar in the header) and choose **Create Farm**.
   - Expect: the "Create Your Farm" form opens at /create-farm.
2. Enter a new Farm Name and a City, and wait for the address to be located.
   - Expect: a message says "Located: " followed by the looked-up place.
3. Press **Create Farm**.
   - Expect: the app moves to Home, and the welcome heading names the new farm.
   - Expect: the farm switcher in the header shows the new farm.
   - Expect: the API lists both farms, and the user's role on the new farm is Admin (checked through the API).

## Not covered
- Real geocoding, and the form's validation or error paths.
