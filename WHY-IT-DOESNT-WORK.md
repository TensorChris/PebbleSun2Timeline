# Warum die Timeline-Pins nicht funktionieren

## Das Problem (gefunden via ADB Logs)

Die ADB-Logs zeigen klar das Problem:

```
14:00:06.676  App 8f495cc7-b285-4eff-a661-912e738de7b0 does not have PKJS
```

**PebbleKit JavaScript (PKJS) wird bei sideloaded Apps NICHT ausgeführt!**

## Warum?

Rebble/Pebble führen JavaScript aus Sicherheitsgründen nur für Apps aus, die über den Developer Portal registriert sind. Bei sideloaded Apps (über `pebble install`) wird das JavaScript komplett ignoriert.

Das bedeutet:
- ❌ Keine Geolocation
- ❌ Keine OpenWeatherMap API-Aufrufe
- ❌ Keine Timeline-Pins
- ❌ Die ganze JavaScript-Logik läuft nicht

## Die Lösung

**Die App MUSS im Rebble Developer Portal hochgeladen werden!**

### Schritt 1: Portal-Upload

1. Gehe zu: **https://dev-portal.rebble.io**
2. Erstelle einen Account (falls noch nicht geschehen)
3. Lade `releases/PebbleSun2Timeline-v1.3-UPLOAD-TO-PORTAL.pbw` hoch
4. **Enable Timeline** in den App-Einstellungen
5. Warte, bis der Upload verarbeitet wurde

### Schritt 2: App neu installieren

**Option A: Aus dem Rebble Appstore (empfohlen)**
- Öffne die Pebble-App auf deinem Handy
- Gehe zum Appstore
- Suche nach "Sunrise & Sunset Timeline"
- Installiere die App

**Option B: Via Pebble CLI (funktioniert nach Portal-Upload)**
```bash
/Users/chris/Library/Python/3.9/bin/pebble install --phone <PHONE_IP>
```

Aber: Die Portal-Version hat Priorität und wird PKJS aktivieren!

### Schritt 3: Logs checken

Nach dem Portal-Upload solltest du sehen:

```bash
adb logcat | grep "8f495cc7"
```

**Vorher (sideloaded):**
```
App 8f495cc7-b285-4eff-a661-912e738de7b0 does not have PKJS
```

**Nachher (Portal):**
```
[PKJS:LOG] "==========================================="
[PKJS:LOG] "PebbleKit JS ready!"
[PKJS:LOG] "Testing timeline token..."
[PKJS:LOG] "Timeline token obtained: ..."
```

## Was passiert dann?

Nach dem Portal-Upload:

1. ✅ JavaScript wird ausgeführt
2. ✅ Geolocation funktioniert
3. ✅ OpenWeatherMap API wird aufgerufen
4. ✅ Timeline-Pins werden erstellt
5. ✅ Pins erscheinen in der Timeline

Die App wird:
- Deinen Standort ermitteln (oder Berlin als Fallback)
- Wetterdaten für 3 Tage abrufen
- 6 Timeline-Pins erstellen (Sunrise + Sunset × 3 Tage)
- Status-Updates auf der Uhr anzeigen

## Debugging nach Portal-Upload

**Logs ansehen:**
```bash
adb logcat | grep -i "PKJS\|8f495cc7"
```

**Was du sehen solltest:**
- `[PKJS:LOG] "App.js loaded"`
- `[PKJS:LOG] "PebbleKit JS ready!"`
- `[PKJS:LOG] "Timeline token obtained"`
- `[PKJS:LOG] "Location acquired"`
- `[PKJS:LOG] "Weather data received"`
- `[PKJS:LOG] "Inserting sunrise pin"`
- `[PKJS:LOG] "Success! 6 pins created"`

## Zusammenfassung

| Situation | JavaScript | Timeline | Lösung |
|-----------|-----------|----------|---------|
| Sideloaded (jetzt) | ❌ Läuft nicht | ❌ Keine Pins | Portal-Upload! |
| Portal-registriert | ✅ Läuft | ✅ Pins funktionieren | ✅ Fertig! |

**Bottom Line:** Ohne Portal-Upload = Keine Timeline-Pins. Das ist eine fundamentale Einschränkung von Pebble/Rebble für Sicherheit.
