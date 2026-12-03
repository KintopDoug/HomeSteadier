---
id: GARD-017
title: When saving a moved bed fails, the garden shows an error and returns the bed
area: garden
tags: [garden, move, negative]
priority: P2
---

## Preconditions
- A signed-in user who is the Admin of one farm whose garden has one rectangle bed "Alpha Bed" at position (0, 0), created through the API.
- Saving a bed (the browser's PUT request to the bed) is made to fail with a 500 server error.

## Steps
1. On Home, choose **Garden Assistant** and click Alpha Bed.
   - Expect: Alpha Bed is selected.
2. Drag Alpha Bed 80 px to the right and release.
   - Expect: the details panel shows "Error" and the message "Unable to save the bed. It was returned to its last saved position."
   - Expect: the bed is drawn back where it started, and read back through the API it is still at position (0, 0).
