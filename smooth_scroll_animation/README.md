# Smooth Scroll Image Sequence Animation

## Contents
- `frames/frame_0001.webp` to `frame_0096.webp` — 96 extracted WebP frames (1280x720)
- `index.html` — Sticky full-viewport scroll container
- `style.css` — Layout and responsive styling
- `script.js` — Canvas preloader, `object-fit: cover` renderer, and inertial lerp scroll scrubber

## Usage
1. Serve the folder with any local or static web server (e.g., `npx serve .` or VS Code Live Server) so browsers can load the WebP frames cleanly.
2. Adjust `.scroll-hero { height: 400vh; }` in `style.css` to make the scroll animation faster or slower.
3. Toggle `REVERSE_SEQUENCE` in `script.js` (`true` reveals the internal architecture as you scroll down; `false` plays the video in its original order).
