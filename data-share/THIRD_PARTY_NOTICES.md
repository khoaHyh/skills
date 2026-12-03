# Third-Party Notices

This skill includes templates adapted from the [HyperFrames](https://github.com/heygen-com/hyperframes)
registry (Copyright 2026 HeyGen, Inc.), licensed under the Apache License, Version 2.0.
A copy of the license is included in `LICENSE-hyperframes`.

## Adapted HyperFrames Registry Items

| Local template | Adapted from HyperFrames registry item | Summary of modifications |
| --- | --- | --- |
| `templates/compositions/title-card.html` | `components/titlecard-calm.html` | Adapted into an optional centered brand logo and/or tracked uppercase wordmark intro on a dot-grid canvas with frame-0 visibility and multi-aspect (`1:1`, `16:9`, `4:5`) dark/light tokens. |
| `templates/compositions/big-number.html` | `components/count-up.html`, `mk-progress-stat.html` | Combined deterministic frame-row tabular monospace count-up with ranked horizontal bar (`bars`) and side-by-side comparison (`pair`) layouts across dark/light themes and three aspect ratios. |
| `templates/compositions/delta.html` | `components/chart-story.html` | Adapted reading-order staggered bar growth, exact raw value display, and better-side accent emphasis into numbered horizontal comparison rows (`ranked`) and paired vertical columns (`columns`). |
| `templates/compositions/list.html` | `mk-specs-list.html` | Converted into `<template>` sub-composition with seek-safe `fromTo` staggered reveals, numbered mono indices, full-width accented lead bar (`rows`), two-column (`grid`) layout, and multi-aspect adaptation. |

The generated HyperFrames compositions reference GSAP (`gsap@3.15.0`) via jsDelivr, matching the
standard `npx hyperframes init` project scaffold. The standalone `embed.html` output has no
external dependencies or scripts.
