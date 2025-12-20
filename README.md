# Sunrise & Sunset Timeline App für Pebble

Eine Pebble-App, die Sonnenauf- und Sonnenuntergangszeiten in die Pebble Timeline schreibt, zusammen mit Wetterinformationen.

## Features

- Erstellt Timeline-Pins für Sonnenaufgang und Sonnenuntergang
- Zeigt Wetterinformationen an (Min/Max Temperatur, Wetterzustand)
- Erstellt Pins für die nächsten 3 Tage
- Nutzt den aktuellen Standort automatisch
- Fallback auf Berlin, Deutschland bei Standortproblemen

## Voraussetzungen

1. **Pebble SDK 3.x** installiert
2. **OpenWeatherMap API Key** (kostenlos erhältlich)
3. **WICHTIG: App muss im Pebble Developer Portal hochgeladen werden** (siehe unten)

## ⚠️ WICHTIG: Timeline Setup

**Timeline-Pins funktionieren NUR, wenn die App im Pebble Developer Portal hochgeladen und Timeline aktiviert ist!**

### Timeline im Developer Portal aktivieren:

1. Gehe zu https://dev-portal.getpebble.com (oder https://dev-portal.rebble.io für Rebble)
2. Logge dich ein
3. Klicke auf "My Apps"
4. Lade die .pbw Datei hoch (aus `releases/` Ordner)
5. Gehe zu den App-Details
6. Klicke auf **"Enable Timeline"**
7. Optional: Konfiguriere Whitelisting für Sandbox-Mode

**Ohne diese Schritte wird die App "Timeline ERROR! See logs" anzeigen!**

## Setup

### 1. OpenWeatherMap API Key erhalten

1. Gehe zu [https://openweathermap.org/](https://openweathermap.org/)
2. Erstelle einen kostenlosen Account
3. Gehe zu "API keys" in deinem Profil
4. Kopiere deinen API Key

### 2. API Key in die App einfügen

Öffne die Datei `src/js/app.js` und ersetze:

```javascript
var OPENWEATHERMAP_API_KEY = 'YOUR_API_KEY_HERE';
```

durch:

```javascript
var OPENWEATHERMAP_API_KEY = 'dein_api_key_hier';
```

### 3. App bauen

```bash
cd /Users/chris/PycharmProjects/PebbleSun2Timeline
pebble build
```

### 4. App installieren

```bash
pebble install --phone <PHONE_IP_ADDRESS>
```

oder

```bash
pebble install --emulator <PLATFORM>
```

## Verwendung

1. Öffne die App auf deiner Pebble
2. Die App holt automatisch deinen Standort
3. Ruft Wetterdaten von OpenWeatherMap ab
4. Erstellt Timeline-Pins für die nächsten 3 Tage
5. Die Pins erscheinen in deiner Timeline zu den jeweiligen Zeiten

## Pin-Format

Die Timeline-Pins zeigen:

**Sonnenaufgang:**
```
Sonnenaufgang
06:42 in Berlin | 12°C - 18°C, Sonnig
```

**Sonnenuntergang:**
```
Sonnenuntergang
20:15 in Berlin | 12°C - 18°C, Sonnig
```

## Konfiguration

In `src/js/app.js` kannst du anpassen:

- `DAYS_TO_CREATE`: Anzahl der Tage (Standard: 3)
- Fallback-Standort in der `locationError()` Funktion (Standard: Berlin)

## Technische Details

### Projektstruktur

```
PebbleSun2Timeline/
├── appinfo.json              # App-Konfiguration
├── wscript                   # Build-Konfiguration
├── src/
│   ├── main.c               # C-Code (zeigt nur Status)
│   └── js/
│       ├── app.js           # Haupt-JavaScript-Logik
│       └── timeline.js      # Timeline API Library
└── resources/
    └── images/              # App-Icons (falls benötigt)
```

### Verwendete APIs

1. **OpenWeatherMap Daily Forecast API**
   - Endpoint: `https://api.openweathermap.org/data/2.5/forecast/daily`
   - Liefert Sonnenauf-/-untergang und Wetterdaten

2. **Pebble Timeline API**
   - URL: `https://timeline-api.getpebble.com/v1/user/pins/`
   - Erstellt User-Pins in der Timeline

### Datenfluss

1. App startet → JavaScript `ready` Event
2. Geolocation API holt aktuellen Standort
3. OpenWeatherMap API-Aufruf mit Koordinaten
4. Extraktion von Sonnenauf-/-untergang und Wetterdaten
5. Erstellung von 6 Timeline-Pins (2 pro Tag × 3 Tage)
6. Push der Pins zur Pebble Timeline API

## Fehlerbehandlung

- **Standortfehler**: Verwendet Berlin als Fallback
- **API-Fehler**: Werden in der Console geloggt
- **Timeline-Fehler**: Responses werden geloggt

## Logs ansehen

```bash
pebble logs --phone <PHONE_IP_ADDRESS>
```

oder

```bash
pebble logs --emulator <PLATFORM>
```

## Troubleshooting

### App zeigt "Timeline ERROR! See logs"

**Dies ist das häufigste Problem!** Die App wurde nicht im Developer Portal hochgeladen oder Timeline ist nicht aktiviert.

**Lösung:**
1. Lade die App im Developer Portal hoch: https://dev-portal.rebble.io
2. Klicke auf "Enable Timeline" in den App-Einstellungen
3. Installiere die App neu auf der Uhr

**Um die Logs zu sehen:**
```bash
/Users/chris/Library/Python/3.9/bin/pebble logs --phone <PHONE_IP>
```

Die Logs zeigen genau, was schief geht!

### Pins erscheinen nicht in der Timeline

1. Überprüfe den Status auf der Uhr - es sollte "Success! 6 pins created" zeigen
2. Warte ~15 Sekunden nach dem App-Start
3. Öffne die Timeline auf der Uhr (Pfeiltaste nach oben)
4. Überprüfe die Logs: Die App zeigt detaillierte Informationen über jeden Schritt

### App zeigt "Weather Error: 401"

**Problem:** OpenWeatherMap API Key ist ungültig

**Lösung:**
- Überprüfe, ob der API Key korrekt in `src/js/app.js` eingetragen ist
- Neue API Keys brauchen bis zu 2 Stunden zur Aktivierung
- Teste den API Key in einem Browser: `https://api.openweathermap.org/data/2.5/forecast/daily?lat=52.52&lon=13.4&cnt=3&units=metric&appid=DEIN_KEY`

### App zeigt "Weather Error: 429"

Du hast das kostenlose Limit von 1000 Anfragen/Tag überschritten.

### App zeigt "Using Berlin"

Die Geolocation hat nicht funktioniert, die App verwendet Berlin als Fallback-Standort. Das ist OK!

### Status-Meldungen verstehen

Die App zeigt verschiedene Status-Meldungen:
- **"Starting..."** - App initialisiert
- **"Timeline OK"** - Timeline-Token erfolgreich abgerufen (Portal-Setup OK!)
- **"Getting location..."** - Standort wird ermittelt
- **"Location OK"** oder **"Using Berlin"** - Standort ermittelt
- **"Fetching weather..."** - Wetterdaten werden abgerufen
- **"Weather OK"** - Wetterdaten erfolgreich
- **"Creating pins..."** - Pins werden erstellt
- **"Pins: X/6"** - Fortschritt der Pin-Erstellung
- **"Success! 6 pins created"** - Alles fertig!

## Lizenz

Dieses Projekt basiert auf den offiziellen Pebble-Beispielen:
- [timeline-push-pin](https://github.com/pebble-examples/timeline-push-pin/)
- [pebblekit-js-weather](https://github.com/pebble-examples/pebblekit-js-weather)

## Credits

- OpenWeatherMap für die Wetter-API
- Pebble für die Timeline-API und Beispiel-Code
