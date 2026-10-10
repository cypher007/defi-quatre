---
name: SVG animation placement
description: Keep SVG elements correctly positioned when adding CSS motion effects.
---

Do not apply a CSS transform animation to the same SVG group that uses a transform attribute for placement. Use a stationary outer group for positioning and a separate inner group for rotation/scale motion, or omit the animation.

**Why:** CSS transform wins over the SVG presentation attribute. A maze key appeared at the top-left instead of its actual collectible cell even though its game coordinates were correct.

**How to apply:** When animating SVG game objects or icons, keep world-position and local-animation transforms separate and inspect the rendered object location, not only its state coordinates.
