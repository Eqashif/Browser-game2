# Neon Dodge

A browser game built with HTML5 Canvas and plain JavaScript, with help from an AI assistant.

**Play:** https://eqashif.github.io/Browser/

## Controls
- Left/Right arrows or A/D, or hold the left/right side of the game on a phone
- Enter or tap to start and restart

## Features
- Score (10 points per second) and saved high score
- Difficulty increases every 20 seconds
- Shield (green) and slow-motion (yellow) power-ups
- Sound and particle effects

## How it works
- **Game loop:** `requestAnimationFrame` calls `update` then `draw`; `dt` keeps speed the same on any screen.
- **Collision:** two rectangles collide if they overlap both horizontally and vertically (`hits`).
- **Difficulty:** `level()` rises every 20 seconds, making blocks faster and more frequent.
