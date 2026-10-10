---
name: Browser tests for timed arcade rounds
description: Avoid stale moving-target coordinates and expired rounds during browser-test orchestration.
---

Start or reset an owned test round in the same browser automation operation that calculates fresh coordinates and performs its timed inputs. Do not split moving-target coordinate reads and clicks across agent turns.

**Why:** Browser orchestration delays allowed short fruit rounds to finish before scripted clicks could run. Static screenshots showed correct artwork, but those attempts could not establish whether real-time hit detection worked.

**How to apply:** Prepare the script before starting the clock. For moving targets, schedule inputs near a low-velocity point on the trajectory and calculate positions immediately before input. Only reset the tester's own development room. Report inconclusive automation honestly rather than treating missed or expired inputs as proof of an application defect.
