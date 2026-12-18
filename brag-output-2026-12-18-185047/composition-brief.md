# Hyperframes composition brief: OneClickCredentials

Deliver `brag.mp4` from `composition/`, 21 seconds, 1920×1080 at 30 fps. Use the storyboard and cue windows in [brag-plan.md](brag-plan.md).

LOOK: A polished registrar's desk in close-up. Warm white paper against nearly black ink, orange selections, oversized Geist headings, Geist Mono references. Source background oklch(0.985 0 0), text oklch(0.145 0 0), accent oklch(0.553 0.195 38.402). Use #fafafa, #0a0a0a and dark orange #c2410c on paper, lifted orange on black.

Project root `../`: PRODUCT.md, src/app/globals.css, layout.tsx, student NewRequestForm and PaymentStep, landing hero tracker and public/help/en document, method, calendar and status. Use public/icon.svg. Rebuild the controls enlarged for video. No live data, campus affiliation, actual checkout or promise of instant fulfillment.

0–3: Fan a diploma and transcript under “Two documents. One request.” 3–7.35: Check both under “Select Documents” and update “Total due”. 7.35–10.93: slide in payment options and choose “Cash at pickup”. 10.93–14.2: replace with calendar and highlight date and PM. 14.2–18.01: expand tracker and land “Ready for pickup”. 18.01–21: “OneClickCredentials” and “Save the trip for pickup.”

Local Happy Beats Business Moves vol. 10, from zero, fade under signoff. Match paper, taps and ready bell to motion using bundled sfx-analysis.md. No voice or reactive effects. Check runtime, layout and contrast before local delivery render; use settled hook as thumbnail.

## Editing the video

From this directory, after installing the app dependencies, restore the local Geist fonts and GSAP runtime, then check and preview:

```sh
cp ../node_modules/next/dist/next-devtools/server/font/geist-latin.woff2 ../node_modules/next/dist/next-devtools/server/font/geist-mono-latin.woff2 composition/assets/
npm install --prefix composition --no-save --no-package-lock gsap@3.15.0
cd composition
npx hyperframes@0.10.46 check
npx hyperframes@0.10.46 preview
```

Music: [Sascha Ende, ende.app](https://ende.app/en), “Happy Beats / Business Moves” Vol. 10, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The soundtrack uses the first 21 seconds with fades. Keep the credit in `share-copy.txt` when posting. Sound effects: Kenney.nl (CC0).
