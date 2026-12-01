'use strict';

// Site icon: a comic page of three panels, one of them in the logo orange.
const SIZES = { '/favicon.ico': 32, '/apple-touch-icon.png': 180 };

// `radius` rounds the dark background; iOS rounds the icon itself and
// renders transparent corners in black, hence the square variant.
const svg = radius => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
<rect width="64" height="64" rx="${radius}" fill="#0f172a"/>
<path d="M9 9H55V26L9 32Z" fill="#e2e8f0"/>
<path d="M9 38L28 35.5V55H9Z" fill="#e2e8f0"/>
<path d="M34 34.7L55 32V55H34Z" fill="#f97316"/>
</svg>`;

/** Adds the icon routes. They are public: browsers fetch them before login. */
function register(app, sharp) {
  app.get('/favicon.svg', (_req, res) => res.type('svg').send(svg(12)));

  for (const [route, size] of Object.entries(SIZES)) {
    const radius = route === '/favicon.ico' ? 12 : 0;
    let png;
    app.get(route, async (_req, res) => {
      try {
        png ??= await sharp(Buffer.from(svg(radius)), { density: 72 * size / 64 }).png().toBuffer();
        // Browsers accept PNG content under the .ico name
        res.type('png').send(png);
      } catch (e) { res.status(500).end(); }
    });
  }
}

const links = `<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">`;

module.exports = { register, links };
