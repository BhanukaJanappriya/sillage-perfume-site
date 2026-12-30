# Sillage

![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=flat-square&logo=html5&logoColor=white)
![CSS](https://img.shields.io/badge/CSS-1572B6?style=flat-square)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=black)
![WebGL](https://img.shields.io/badge/WebGL-990000?style=flat-square&logo=webgl&logoColor=white)
![Dependencies](https://img.shields.io/badge/dependencies-none-4a1020?style=flat-square)
![Build](https://img.shields.io/badge/build%20step-none-b8405c?style=flat-square)
[![License: All rights reserved](https://img.shields.io/badge/license-all%20rights%20reserved-4a1020?style=flat-square)](LICENSE)

A landing page for a fictional perfume, with a real-time glass bottle that bends the word behind it.

![The Sillage bottle refracting the giant word behind it](docs/hero.jpg)

## Overview

Scrolling plays one day on the skin. The word behind the bottle dissolves like smoke from Sillage to Bergamot, Rose and Oud while the liquid drops, the palette shifts and the clock runs from 0:00 to 24:00. Scrolling back reverses the day.

| Bergamot | Rose | Oud |
| :---: | :---: | :---: |
| ![Bergamot scene](docs/bergamot.jpg) | ![Rose scene](docs/rose.jpg) | ![Oud scene](docs/oud.jpg) |

![The making scene, with rose petals drifting behind the filling bottle](docs/making.jpg)

## Features

- **Ray-traced glass.** A WebGL fragment shader follows each ray through the glass and liquid, then on to the word behind.
- **Scroll-driven story.** One pinned scene controls the text, colours, liquid level and clock.
- **Pointer response.** The bottle turns with the pointer and the liquid tips as it moves.
- **Hour by hour chart.** A draggable timeline lights up and names the notes present at any hour.
- **Live making scene.** Rose petals fall and bend through the glass while the bottle fills and the blend deepens to amber. Drag to turn the bottle, or use the play button, slider and step buttons.
- **Bottle sizes.** Choosing 30, 50 or 100 ml updates the bottle, prices and duration.
- **About view.** The IdeaBloomLab page opens at `#about` and works with the browser back button.
- **Responsive layout.** Longer words stack three times behind the bottle on portrait screens.
- **Reduced motion.** The scenes stand still and the story reads as ordinary text.
- **Adaptive quality.** Render resolution drops on slower devices to protect the frame rate.

## Getting started

There is nothing to install or build. Clone the repository and open `index.html` in a browser with WebGL enabled.

```bash
git clone https://github.com/BhanukaJanappriya/sillage-perfume-site.git
cd sillage-perfume-site
```

To use a local server instead:

```bash
python -m http.server 8000
```

Then visit `http://localhost:8000`. The fonts load from Google Fonts, so an internet connection is needed to see the intended typography.

## Project structure

```text
.
├── index.html    Page markup and content
├── styles.css    Layout, theme and responsive rules
├── main.js       Page controls, scroll scene and WebGL shader
├── images/       Portrait and optional photography
├── docs/         README screenshots
└── LICENSE       Copyright notice and terms
```

## Images

| File | Section | Required |
| --- | --- | --- |
| `images/profile.jpg` | About us portrait | Yes |
| `images/wake.jpg` | The name | No, the page draws its own surface without it |

## Customisation

| What to change | Where in `main.js` |
| --- | --- |
| Scent notes, hours and colours | `notes` |
| Sizes, prices and duration | `sizes` |
| Scene colours and liquid level | `states` |
| Making scene colours | `keys` |

## Disclaimer

This is a design concept. The perfume, its figures and its prices are fictional, and the email form does not send anything.

## License

© 2026 IdeaBloomLab. All rights reserved. The source is published for viewing only and may not be copied, resold or reused without written permission. See [LICENSE](LICENSE).

## Author

**Bhanuka Janappriya** · [@BhanukaJanappriya](https://github.com/BhanukaJanappriya)
