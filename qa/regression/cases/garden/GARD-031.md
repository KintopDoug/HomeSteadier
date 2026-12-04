---
id: GARD-031
title: The details panel renames a bed and changes its sunlight, and the change is saved
area: garden
tags: [garden, details, edit]
priority: P1
---

## Preconditions
- A signed-in user who is the Admin of one farm with one rectangle bed named "Alpha Bed".

## Steps
1. On Home, choose **Garden Assistant** and click Alpha Bed.
   - Expect: the details panel shows the **Name** field with "Alpha Bed".
2. Replace the **Name** with "Renamed Bed" and press Enter.
   - Expect: the panel heading reads "Renamed Bed" and the bed is drawn with that name.
   - Expect: the beds read back through the API contain "Renamed Bed" and no "Alpha Bed".
3. Replace **Sunlight hours** with "8" and press Enter.
   - Expect: the panel shows "Sunlight: 8 hours" and the save status reads "Saved".
   - Expect: the bed read back through the API has sunlightHours 8.

## Not covered
- Editing size, position and rotation, and dragging resize handles.
