# Zuhause Kompakt – das deutsche Handy-Dashboard für Home Assistant

![Zuhause Kompakt](bilder/vorschau.png)

Ein fertiges Dashboard, das sich **von selbst baut**: Es liest deine Räume und Geräte aus Home Assistant und ordnet alles übersichtlich an. Du musst keine Gerätenamen eintippen. Installieren geht mit wenigen Klicks über den **Marketplace** von Home Assistant.

**Seiten:**
- **Übersicht:** Begrüßung mit Datum, Wetter, wer zu Hause ist, „Alle Lichter aus“, was gerade an oder offen ist
- **Räume:** jeder Raum mit seinen Geräten, Temperatur und Luftfeuchte oben
- **Licht**, **Rollos**, **Klima** (mit Temperaturverlauf), **Kameras**

Seiten ohne passende Geräte werden automatisch weggelassen.

> **Kostenlos.** Gefällt dir das Dashboard? Dann freue ich mich über einen Kaffee: ☕ **[Spendier mir einen Kaffee](https://ko-fi.com/zuhausekompakt)**. Freiwillig, das Dashboard bleibt so oder so gratis.

---

## Einbauen

### Weg A: über den Marketplace (empfohlen, ab Home Assistant 2026.11)
1. **Einstellungen → Marketplace**
2. In der Suche **Zuhause Kompakt** eingeben.
   (Beim ersten Mal fragt Home Assistant nach einer Verbindung mit GitHub. Dafür reicht ein kostenloses GitHub-Konto.)
3. **Zuhause Kompakt** öffnen und auf **Installieren** klicken.
   (Wird es nicht gefunden: oben rechts **Aus Link hinzufügen** und `https://github.com/pinoxl1973-pixel/zuhause-kompakt` eintragen.)
4. Seite neu laden. Die Datei wird automatisch eingetragen, weiter mit **Dashboard anlegen** unten.

Updates zeigt Home Assistant dann ganz normal unter **Einstellungen → Updates** an.

### Weg B: von Hand (ohne GitHub-Konto)
1. Kopiere `zuhause-kompakt.js` in den Ordner **`config/www/zuhause-kompakt/`** deines Home Assistant.
   (Zum Beispiel mit dem Add-on „File editor“ oder „Samba share“. Gibt es den Ordner `www` noch nicht, lege ihn an und starte Home Assistant einmal neu.)
2. **Einstellungen → Dashboards**, oben rechts **⋮ → Ressourcen**
   (Siehst du „Ressourcen“ nicht: Klicke unten links auf deinen Namen und schalte **Erweiterter Modus** ein.)
3. **Ressource hinzufügen**
   - URL: `/local/zuhause-kompakt/zuhause-kompakt.js?v=1.1.3`
   - Typ: **JavaScript-Modul**

### Dashboard anlegen
1. **Einstellungen → Dashboards → Dashboard hinzufügen → Neues Dashboard von Grund auf**
2. Name, zum Beispiel „Zuhause“, und speichern
3. Dashboard öffnen, oben rechts **✏️ (Bearbeiten) → ⋮ → Raw-Konfigurationseditor**
4. Alles löschen und das hier einfügen:

```yaml
strategy:
  type: custom:zuhause-kompakt
  titel: Unser Zuhause
```

5. Speichern, fertig. Einmal die Seite neu laden (in der App: nach unten ziehen).

---

## Wichtig: Räume anlegen
Das Dashboard ordnet Geräte nach **Bereichen**. Unter **Einstellungen → Bereiche, Etiketten & Zonen** legst du deine Räume an und ordnest die Geräte zu. Neue Geräte erscheinen danach **automatisch** im Dashboard.

## Anpassen (optional)

```yaml
strategy:
  type: custom:zuhause-kompakt
  titel: Familie Muster
  personen: false             # Namen oben nicht anzeigen
  nicht_verfuegbare: true     # auch Geräte mit "Nicht verfügbar" zeigen (Standard: aus)
  alle_schalter: true         # auch Neben-Schalter von Lautsprechern, Tablets usw. (Standard: aus)
  ausblenden:                 # einzelne Geräte weglassen
    - switch.steckdose_test
    - light.alte_lampe
  bereiche_ausblenden:        # ganze Räume weglassen (Bereichs-ID)
    - garage
  bereiche_reihenfolge:       # diese Räume zuerst
    - wohnzimmer
    - kuche
    - schlafzimmer
```

Die **Bereichs-ID** steht in der Adresszeile, wenn du unter „Bereiche“ einen Raum öffnest.

## Fragen und Probleme
- **„Timeout waiting for strategy element …“ oder „Custom element doesn't exist: zuhause-kompakt“:** Die Datei ist noch nicht geladen. Seite neu laden; in der Handy-App: **Einstellungen → Companion App → Fehlerbehebung → Frontend-Cache zurücksetzen**. Bei Weg B prüfen, ob die Ressource eingetragen ist.
- **Der Code wurde beim Kopieren zu einer Zeile zusammengezogen** (passiert oft aus Facebook oder WhatsApp): Diese eine Zeile funktioniert genauso: `strategy: {type: custom:zuhause-kompakt}`
- **Es erscheint nur eine Seite mit einem Hinweis:** Der Code steckt in einer einzelnen Ansicht statt im ganzen Dashboard. Im **Raw-Konfigurationseditor** des Dashboards alles löschen und nur die drei Zeilen aus „Dashboard anlegen“ einfügen.
- **Raum ist leer oder fehlt:** Den Geräten ist kein Bereich zugeordnet.
- **Ein Gerät heißt doppelt, zum Beispiel „Bad Bad Licht“:** Benenne das Gerät in Home Assistant um. Der Raumname am Anfang wird automatisch weggelassen.

## Danke ☕
Ich baue „Zuhause Kompakt“ in meiner Freizeit. Wenn es dir Zeit spart, freue ich mich über eine kleine Spende: **[Spendier mir einen Kaffee](https://ko-fi.com/zuhausekompakt)**.
Wünsche und Fehler gerne melden. Was oft gewünscht wird, kommt ins nächste Update.

Lizenz: MIT (siehe LICENSE)
