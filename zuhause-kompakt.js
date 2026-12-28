/*
 * Zuhause Kompakt – deutsches Handy-Dashboard für Home Assistant
 * Version 1.1.3
 *
 * Eine Dashboard-Strategie: Sie baut das Dashboard beim Öffnen automatisch
 * aus deinen Bereichen (Räumen) und Geräten zusammen.
 * - nutzt nur eingebaute Karten von Home Assistant
 * - liest nur, was Home Assistant ohnehin ans Dashboard gibt (hass.states/entities/devices/areas)
 * - keine Netzwerkzugriffe, nichts wird gespeichert, kein nachgeladener Code
 * - geschaltet wird nur, wenn du selbst eine Kachel antippst
 *
 * Einbinden: siehe README.md (Marketplace oder von Hand), dann im Dashboard:
 *   strategy:
 *     type: custom:zuhause-kompakt
 *     # optional:
 *     # titel: Unser Zuhause
 *     # personen: false        (Namen oben nicht anzeigen)
 *     # nicht_verfuegbare: true (auch Geräte mit "Nicht verfügbar" zeigen)
 *     # alle_schalter: true     (auch Neben-Schalter von Lautsprechern, Tablets usw. zeigen)
 *     # ausblenden: [light.testlampe, switch.irgendwas]
 *     # bereiche_ausblenden: [garage]
 *     # bereiche_reihenfolge: [wohnzimmer, kuche, schlafzimmer]
 *
 * Lizenz: MIT
 */

const ZK_VERSION = "1.1.3";

// Diese Gerätearten kommen als Kacheln in die Räume (Reihenfolge = Anzeige)
const ZK_RAUM_DOMAINS = ["light", "switch", "cover", "climate", "fan", "lock", "media_player", "vacuum", "humidifier", "valve", "input_boolean"];
const ZK_OFFEN_KLASSEN = ["window", "door", "garage_door", "opening"];

// Jinja-Liste aus Entitäts-IDs, z. B. ['light.a','light.b'] (IDs enthalten nur a-z, 0-9, _ und .)
function zkJinjaListe(ids) {
  return "[" + ids.map(id => "'" + id + "'").join(",") + "]";
}

// Daten aus Home Assistant sammeln
function zkSammeln(config, hass) {
  const aus = new Set(config.ausblenden || []);
  const bereicheAus = new Set(config.bereiche_ausblenden || []);
  const reg = hass.entities || {};
  const devices = hass.devices || {};
  const states = hass.states || {};

  const zeigeNichtVerfuegbar = config.nicht_verfuegbare === true;
  const roh = [];
  for (const id of Object.keys(states)) {
    const r = reg[id];
    if (aus.has(id)) continue;
    if (r && (r.hidden || r.entity_category)) continue;     // versteckte und Technik-Entitäten weglassen
    const st = states[id];
    if (!st) continue;
    const domain = id.split(".")[0];
    if (!zeigeNichtVerfuegbar && st.state === "unavailable" && domain !== "camera") continue;
    if (domain === "person" && st.state === "unknown") continue;   // Personen ohne Ortung
    const device = (r && r.device_id) || null;
    const area = (r && r.area_id) || (device && devices[device] && devices[device].area_id) || null;
    roh.push({ id, domain, area, device, klasse: st.attributes.device_class || null, name: st.attributes.friendly_name || id });
  }

  // Hat ein Gerät ein "Hauptteil" (Lampe, Lautsprecher, Heizung, Schloss ...), dann seine Neben-Schalter weglassen
  // (z. B. Echo: Bluetooth/Zufall/Wiederholen, Tablet: Bildschirmschoner, Luftreiniger: Kindersicherung).
  const HAUPT = ["light", "cover", "climate", "media_player", "fan", "vacuum", "lock", "humidifier", "valve", "alarm_control_panel", "camera"];
  const hatHaupt = new Set(roh.filter(e => e.device && HAUPT.includes(e.domain)).map(e => e.device));
  const eintraege = config.alle_schalter === true ? roh
    : roh.filter(e => !((e.domain === "switch" || e.domain === "select" || e.domain === "input_boolean") && e.device && hatHaupt.has(e.device)));

  let bereiche = Object.values(hass.areas || {}).filter(a => !bereicheAus.has(a.area_id));
  const reihe = config.bereiche_reihenfolge || [];
  bereiche.sort((a, b) => {
    const ia = reihe.indexOf(a.area_id), ib = reihe.indexOf(b.area_id);
    if (ia !== -1 || ib !== -1) return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
    return a.name.localeCompare(b.name, "de");
  });
  return { eintraege, bereiche };
}

// "Wohnzimmer Deckenlampe" im Raum Wohnzimmer -> "Deckenlampe"
function zkKurzname(name, bereichName) {
  if (!bereichName) return name;
  const n = name.trim();
  if (n.toLowerCase().startsWith(bereichName.toLowerCase() + " ")) {
    const rest = n.slice(bereichName.length).trim();
    if (rest.length > 1) return rest.charAt(0).toUpperCase() + rest.slice(1);
  }
  return n;
}

function zkKachel(e, bereichName) {
  const k = { type: "tile", entity: e.id, name: zkKurzname(e.name, bereichName) };
  if (e.domain === "light") { k.features = [{ type: "light-brightness" }]; k.features_position = "inline"; }
  if (e.domain === "cover") { k.features = [{ type: "cover-open-close" }]; k.features_position = "inline"; }
  if (e.domain === "climate") { k.features = [{ type: "target-temperature" }]; k.grid_options = { columns: 12 }; }
  if (e.domain === "media_player") k.grid_options = { columns: 12 };
  return k;
}

function zkSortiert(liste) {
  return liste.slice().sort((a, b) => {
    const d = ZK_RAUM_DOMAINS.indexOf(a.domain) - ZK_RAUM_DOMAINS.indexOf(b.domain);
    return d !== 0 ? d : a.name.localeCompare(b.name, "de");
  });
}

function zkSensor(eintraege, area, klasse) {
  return eintraege.find(e => e.area === area && e.domain === "sensor" && e.klasse === klasse);
}

// ---------- Seiten ----------
function zkUebersicht(d, hass, config) {
  const { eintraege } = d;
  const personen = eintraege.filter(e => e.domain === "person");
  const wetter = eintraege.find(e => e.domain === "weather");
  const alarm = eintraege.filter(e => e.domain === "alarm_control_panel");
  const schloesser = eintraege.filter(e => e.domain === "lock");
  const lichter = eintraege.filter(e => e.domain === "light");
  const offen = eintraege.filter(e => e.domain === "binary_sensor" && ZK_OFFEN_KLASSEN.includes(e.klasse));

  // Gezählt werden genau die Lampen und Fenster/Türen, die das Dashboard auch zeigt
  // (ohne versteckte, ausgeblendete oder nicht verfügbare).
  const zaehlen =
    "{% set an = " + zkJinjaListe(lichter.map(e => e.id)) + " | select('is_state','on') | list | count %}" +
    "{% set auf = " + zkJinjaListe(offen.map(e => e.id)) + " | select('is_state','on') | list | count %}";

  const begruessung = {
    type: "markdown",
    text_only: true,
    content:
      "{% set h = now().hour %}" +
      "## {{ 'Gute Nacht' if h < 5 else 'Guten Morgen' if h < 11 else 'Hallo' if h < 14 else 'Guten Tag' if h < 18 else 'Guten Abend' }}\n" +
      "{% set tage = ['Montag','Dienstag','Mittwoch','Donnerstag','Freitag','Samstag','Sonntag'] %}" +
      "{% set monate = ['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'] %}" +
      "{{ tage[now().weekday()] }}, {{ now().day }}. {{ monate[now().month - 1] }} {{ now().year }}\n\n" +
      zaehlen +
      "💡 {{ an }} {{ 'Licht' if an == 1 else 'Lichter' }} an" +
      "{% if auf > 0 %} · 🪟 {{ auf }} offen{% else %} · ✅ alles zu{% endif %}",
  };

  const oben = [{ type: "heading", heading: config.titel || "Zuhause", heading_style: "title" }, begruessung];
  if (wetter) oben.push({ type: "weather-forecast", entity: wetter.id, forecast_type: "daily", show_forecast: true });

  const schnell = [{ type: "heading", heading: "Schnell", icon: "mdi:lightning-bolt" }];
  if (lichter.length) schnell.push({
    type: "button", name: "Alle Lichter aus", icon: "mdi:lightbulb-group-off", show_state: false,
    tap_action: { action: "perform-action", perform_action: "light.turn_off", target: { entity_id: lichter.map(e => e.id) },
                  confirmation: { text: "Wirklich alle Lichter ausschalten?" } },
    grid_options: { columns: 6, rows: 2 },
  });
  alarm.forEach(e => schnell.push({ type: "tile", entity: e.id, grid_options: { columns: 6, rows: 2 }, vertical: true }));
  schloesser.forEach(e => schnell.push({ type: "tile", entity: e.id }));

  const status = [{ type: "heading", heading: "Gerade an / offen", icon: "mdi:eye" }];
  if (lichter.length) status.push({ type: "entity-filter", entities: lichter.map(e => e.id), conditions: [{ state: "on" }],
    card: { type: "entities", title: "Lichter an" }, show_empty: false });
  if (offen.length) status.push({ type: "entity-filter", entities: offen.map(e => e.id), conditions: [{ state: "on" }],
    card: { type: "entities", title: "Offen" }, show_empty: false });
  status.push({ type: "markdown", text_only: true, content:
    zaehlen + "{% if an == 0 and auf == 0 %}Alles aus und zu. 👍{% endif %}" });

  const sections = [{ type: "grid", cards: oben }];
  if (schnell.length > 1) sections.push({ type: "grid", cards: schnell });
  sections.push({ type: "grid", cards: status });

  return {
    title: "Übersicht", path: "uebersicht", icon: "mdi:home", type: "sections", max_columns: 3,
    badges: (config.personen === false ? [] : personen).map(p => ({ type: "entity", entity: p.id, show_name: true, show_state: true, show_icon: true })),
    sections,
  };
}

function zkRaeume(d) {
  const sections = [];
  for (const b of d.bereiche) {
    const geraete = zkSortiert(d.eintraege.filter(e => e.area === b.area_id && ZK_RAUM_DOMAINS.includes(e.domain)));
    const temp = zkSensor(d.eintraege, b.area_id, "temperature");
    const feucht = zkSensor(d.eintraege, b.area_id, "humidity");
    if (!geraete.length && !temp) continue;
    const kopf = { type: "heading", heading: b.name, icon: b.icon || "mdi:texture-box", badges: [] };
    if (temp) kopf.badges.push({ type: "entity", entity: temp.id });
    if (feucht) kopf.badges.push({ type: "entity", entity: feucht.id });
    sections.push({ type: "grid", cards: [kopf, ...geraete.map(e => zkKachel(e, b.name))] });
  }
  if (!sections.length) sections.push({ type: "grid", cards: [{ type: "markdown", content:
    "Noch keine Räume mit Geräten gefunden.\n\nLege unter **Einstellungen → Bereiche** deine Räume an und ordne die Geräte zu – dann erscheinen sie hier automatisch." }] });
  return { title: "Räume", path: "raeume", icon: "mdi:floor-plan", type: "sections", max_columns: 4, sections };
}

function zkNurDomain(d, domain, titel, pfad, icon, leerText) {
  const sections = [];
  for (const b of d.bereiche) {
    const g = zkSortiert(d.eintraege.filter(e => e.area === b.area_id && e.domain === domain));
    if (g.length) sections.push({ type: "grid", cards: [{ type: "heading", heading: b.name, icon: b.icon || "mdi:texture-box" }, ...g.map(e => zkKachel(e, b.name))] });
  }
  const ohne = zkSortiert(d.eintraege.filter(e => !e.area && e.domain === domain));
  if (ohne.length) sections.push({ type: "grid", cards: [{ type: "heading", heading: "Ohne Raum", icon: "mdi:help-circle-outline" }, ...ohne.map(e => zkKachel(e, null))] });
  if (!sections.length) return null;
  return { title: titel, path: pfad, icon, type: "sections", max_columns: 4, sections };
}

function zkKlima(d) {
  const sections = [];
  const temps = [];
  for (const b of d.bereiche) {
    const heiz = zkSortiert(d.eintraege.filter(e => e.area === b.area_id && e.domain === "climate"));
    const t = zkSensor(d.eintraege, b.area_id, "temperature");
    const f = zkSensor(d.eintraege, b.area_id, "humidity");
    if (t) temps.push(t.id);
    if (!heiz.length && !t) continue;
    const karten = [{ type: "heading", heading: b.name, icon: b.icon || "mdi:texture-box" }];
    heiz.forEach(e => karten.push(zkKachel(e, b.name)));
    if (t) karten.push({ type: "tile", entity: t.id, name: "Temperatur", grid_options: { columns: 6 } });
    if (f) karten.push({ type: "tile", entity: f.id, name: "Luftfeuchte", grid_options: { columns: 6 } });
    sections.push({ type: "grid", cards: karten });
  }
  if (!sections.length) return null;
  if (temps.length) sections.unshift({ type: "grid", column_span: 2, cards: [
    { type: "heading", heading: "Temperaturen (24 Std.)", icon: "mdi:chart-line" },
    { type: "history-graph", hours_to_show: 24, entities: temps.slice(0, 8), grid_options: { columns: 12, rows: 5 } }] });
  return { title: "Klima", path: "klima", icon: "mdi:thermometer", type: "sections", max_columns: 4, sections };
}

function zkKameras(d) {
  const kams = d.eintraege.filter(e => e.domain === "camera");
  if (!kams.length) return null;
  return { title: "Kameras", path: "kameras", icon: "mdi:cctv", type: "sections", max_columns: 3,
    sections: [{ type: "grid", cards: [{ type: "heading", heading: "Kameras", icon: "mdi:cctv" },
      ...kams.map(e => ({ type: "picture-entity", entity: e.id, show_state: false, grid_options: { columns: 12 } }))] }] };
}

// Home Assistant ruft generate() auf und bekommt die fertigen Seiten (views) zurück.
class ZuhauseKompaktStrategy {
  static async generate(config, hass) {
    config = config || {};
    const d = zkSammeln(config, hass);
    const views = [
      zkUebersicht(d, hass, config),
      zkRaeume(d),
      zkNurDomain(d, "light", "Licht", "licht", "mdi:lightbulb-group"),
      zkNurDomain(d, "cover", "Rollos", "rollos", "mdi:blinds-horizontal"),
      zkKlima(d),
      zkKameras(d),
    ].filter(Boolean);
    return { title: config.titel || "Zuhause", views };
  }
}

// Häufiger Einsteiger-Fehler: Der Code wurde in eine einzelne Ansicht (Seite) eingefügt statt ins ganze Dashboard.
// Dann zeigen wir die Übersicht trotzdem an – mit einem Hinweis, wie man das komplette Dashboard bekommt.
class ZuhauseKompaktViewStrategy {
  static async generate(config, hass) {
    config = config || {};
    const view = zkUebersicht(zkSammeln(config, hass), hass, config);
    view.sections.unshift({ type: "grid", column_span: 3, cards: [{ type: "markdown", content:
      "**Hinweis von Zuhause Kompakt:** Der Code steckt gerade in einer einzelnen Ansicht. " +
      "So bekommst du das komplette Dashboard mit allen Seiten (Räume, Licht, Rollos, Klima …):\n\n" +
      "1. Oben rechts ✏️ → ⋮ → **Raw-Konfigurationseditor**\n" +
      "2. Alles löschen und nur das einfügen:\n\n" +
      "```\nstrategy:\n  type: custom:zuhause-kompakt\n```\n" +
      "Danach **speichern** – fertig." }] });
    return view;
  }
}

if (typeof customElements !== "undefined") {
  if (!customElements.get("ll-strategy-dashboard-zuhause-kompakt")) {
    customElements.define("ll-strategy-dashboard-zuhause-kompakt", class extends HTMLElement {
      static async generate(config, hass) { return ZuhauseKompaktStrategy.generate(config, hass); }
    });
  }
  if (!customElements.get("ll-strategy-view-zuhause-kompakt")) {
    customElements.define("ll-strategy-view-zuhause-kompakt", class extends HTMLElement {
      static async generate(config, hass) { return ZuhauseKompaktViewStrategy.generate(config, hass); }
    });
  }
  console.info("%c ZUHAUSE KOMPAKT %c " + ZK_VERSION, "background:#2b6cb0;color:#fff;padding:2px 6px;border-radius:3px", "");
}
