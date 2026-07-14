# Circular QR code generator

A small, self-contained web page that generates a real, scannable QR code styled as a circular badge — a crisp square QR in the middle, decorative dots filling the ring around it, and a colored border. Everything runs client-side; no server, no data collection, no external requests at runtime.

## Use it

Open `index.html` directly, or visit the hosted version on GitHub Pages once enabled.

- Type a URL or text.
- Adjust dot color, background color, border color/width, QR square size, and decorative dot density.
- Pick an error-correction level (higher levels tolerate more visual styling, at the cost of a denser pattern).
- Download as PNG or SVG.

The QR square itself is never altered by the styling — the decorative dots only fill the space around it, so the code stays fully scannable.

## Local preview

No build step required. Any static file server works, e.g.:

```
npx serve .
```

## Deploying to GitHub Pages

1. Push this folder to a GitHub repo.
2. In the repo settings, enable Pages for the `main` branch, root folder.
3. The site will be live at `https://<username>.github.io/<repo>/`.

## Credits

QR encoding by [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (Kazuhiko Arase, MIT license), vendored in `vendor/qrcode-generator.js`.
