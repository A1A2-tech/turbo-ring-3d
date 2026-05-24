# Turbo Ring 3D

Ein kleines Open-Source-3D-Rennspiel im Browser. Du steuerst das grune Auto, faehrst 3 Runden und musst vor den zwei Rivalen ins Ziel kommen.

![Turbo Ring 3D Screenshot](./turbo-ring-screenshot.jpg)

## Spielen

### Windows, einfacher Start

1. Doppelklicke `start-game.bat`.
2. Das Spiel oeffnet sich automatisch im echten Browser.

Falls Windows nachfragt, erlaube das lokale Starten. Das Spiel laeuft nur auf deinem eigenen Rechner unter `http://127.0.0.1:5174`.

### Terminal

```bash
npm install
npm start
```

Danach oeffnet sich der Browser automatisch. Falls nicht, gehe zu:

```text
http://127.0.0.1:5174
```

## Steuerung

- `W` oder Pfeil nach oben: beschleunigen
- `S` oder Pfeil nach unten: bremsen/rueckwaerts
- `A`/`D` oder Pfeiltasten links/rechts: lenken

## Auf GitHub teilen

1. Erstelle ein neues Repository auf GitHub, zum Beispiel `turbo-ring-3d`.
2. Lade diese Dateien hoch oder pushe den Ordner mit Git.
3. Stelle sicher, dass `README.md`, `LICENSE`, `package.json`, `src/`, `index.html` und `.github/workflows/deploy.yml` enthalten sind.
4. In GitHub: `Settings` -> `Pages` -> `Source` auf `GitHub Actions` stellen.
5. Beim naechsten Push baut GitHub das Spiel und veroeffentlicht es als GitHub Pages-Seite.

## Entwicklung

```bash
npm install
npm run dev
```

## Produktionsbuild

```bash
npm run build
npm run preview
```

## Lizenz

MIT. Du darfst das Spiel frei teilen, veraendern und weiterentwickeln.
