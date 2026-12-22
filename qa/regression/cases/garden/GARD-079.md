---
id: GARD-079
title: Fill bed on a circle bed saves a planting area without an error
area: garden
tags: [garden, plantings, fill, circle]
priority: P2
---

## Preconditions
- A signed-in user who is the Admin of one farm with one circle bed named "Alpha Bed" of radius 1.234567 m.

## Steps
1. On Home, choose **Garden Assistant**, click Alpha Bed, pick "Tomato" in **Search crops** and press **Fill bed**.
   - Expect: the planting list shows one row for "Tomato".
   - Expect: no error alert is shown.
   - Expect: the beds read back through the API list one planting area for "Tomato" in Alpha Bed, with at least 24 corners, every one of them inside the bed's radius.

## Not covered
- Other radii, and the exact number of corners.
