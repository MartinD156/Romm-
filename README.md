# Rommé online

Rommé für bis zu sechs Spieler. Jeder spielt am eigenen Handy, freie Plätze übernimmt der Computer. Der Server prüft jeden Zug und schickt jedem Handy nur die eigenen Karten.

## Auf Render bringen

1. Leg auf github.com ein neues Repository an, zum Beispiel `romme-online`. Es darf privat sein.
2. Klick auf „uploading an existing file“, zieh alle sechs Dateien aus diesem Ordner hinein und bestätige mit „Commit changes“.
3. Wähl auf dashboard.render.com „New“ und dann „Blueprint“. Verbinde das Repository und bestätige. Render liest alle Einstellungen aus `render.yaml`.
4. Nach ein bis zwei Minuten zeigt Render die Adresse an, etwa `https://romme-online.onrender.com`.

Statt „Blueprint“ geht auch „Web Service“: Runtime `Node`, Build Command `npm install`, Start Command `node server.js`, Instance Type `Free`.

## Spielen

Adresse öffnen, „Online“ wählen, Namen eintragen, Tisch eröffnen und den Link über „Mitspieler einladen“ verschicken.

## Gut zu wissen

- Der kostenlose Server schläft nach 15 Minuten ohne Besuch ein. Der erste Aufruf danach dauert etwa eine Minute.
- Laufende Onlinepartien liegen nur im Arbeitsspeicher. Startet der Server neu, sind sie weg.
- Wer die Verbindung verliert, wird nach 45 Sekunden vom Computer vertreten und übernimmt beim Zurückkommen wieder selbst.

## Lokal starten

`node server.js`, dann http://localhost:3000 öffnen. Es müssen keine Pakete installiert werden.

## Dateien

- `engine.js`: Spielregeln und Computergegner, genutzt von Browser und Server
- `server.js`: Tische, Zugprüfung, Verbindung zu den Handys
- `index.html`: Oberfläche
