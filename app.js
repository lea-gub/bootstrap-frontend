const catBtn = document.getElementById("cat-btn");
const catOutput = document.getElementById("cat-output");

async function loadCat() {
    catOutput.innerHTML = '<div class="spinner-border" role="status"></div>';

    try {
        const response = await fetch("https://api.thecatapi.com/v1/images/search");

        if (!response.ok) {
            throw new Error("HTTP-Fehler: " + response.status);
        }

        const data = await response.json();   // Antwort ist ein Array: [{ id, url, width, height }]
        const imageUrl = data[0].url;

        catOutput.innerHTML = `<img src="${imageUrl}" class="img-fluid rounded" alt="Zufällige Katze">`;
    } catch (error) {
        catOutput.innerHTML = '<div class="alert alert-danger">Das Bild konnte nicht geladen werden.</div>';
        console.error(error);
    }
}


// ---------- Bitcoin-Preis ----------
const btcBtn = document.getElementById("btc-btn");
const btcOutput = document.getElementById("btc-output");

// Zahlen schön formatieren: $67,000.00 bzw. CHF 60’000.00
const formatUSD = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const formatCHF = new Intl.NumberFormat("de-CH", { style: "currency", currency: "CHF" });

async function loadBitcoin() {
    btcOutput.innerHTML = '<div class="spinner-border" role="status"></div>';

    try {
        const response = await fetch(
            "https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd,chf"
        );

        if (!response.ok) {
            throw new Error("HTTP-Fehler: " + response.status);
        }

        const data = await response.json();   // { bitcoin: { usd: 67000, chf: 60000 } }
        const usd = data.bitcoin.usd;
        const chf = data.bitcoin.chf;

        btcOutput.innerHTML = `
            <ul class="list-group">
                <li class="list-group-item d-flex justify-content-between">
                    <span>USD</span>
                    <strong>${formatUSD.format(usd)}</strong>
                </li>
                <li class="list-group-item d-flex justify-content-between">
                    <span>CHF</span>
                    <strong>${formatCHF.format(chf)}</strong>
                </li>
            </ul>`;
    } catch (error) {
        btcOutput.innerHTML = '<div class="alert alert-danger">Der Preis konnte nicht geladen werden.</div>';
        console.error(error);
    }
}


// ---------- Wetter (Highcharts) ----------
const LAT = 47.3769;
const LON = 8.5417;

const weatherBtn = document.getElementById("weather-btn");
const weatherOutput = document.getElementById("weather-output");
let weatherChart = null;   // Referenz, damit ein alter Chart beim erneuten Klick zerstört wird

// Stündliche Temperatur und Niederschlag für 5 Tage (MeteoSwiss-Modell)
const WEATHER_URL =
    `https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}` +
    `&hourly=temperature_2m,precipitation&forecast_days=5` +
    `&models=meteoswiss_icon_seamless&timezone=Europe/Zurich`;

async function loadWeather() {
    weatherOutput.innerHTML = '<div class="spinner-border" role="status"></div>';

    try {
        const response = await fetch(WEATHER_URL);

        if (!response.ok) {
            throw new Error("HTTP-Fehler: " + response.status);
        }

        const data = await response.json();

        // Zeiten kommen als lokale Zeit ("2026-11-05T14:00"). Wir hängen "Z" an und
        // lassen Highcharts in UTC rechnen, so zeigt die Achse genau diese Uhrzeiten an.
        const times = data.hourly.time.map((t) => Date.parse(t + "Z"));
        const temps = data.hourly.temperature_2m;
        const rain = data.hourly.precipitation;

        const tempData = times.map((t, i) => [t, temps[i]]);
        const rainData = times.map((t, i) => [t, rain[i]]);

        // Container leeren (Spinner entfernen) und alten Chart aufräumen
        if (weatherChart) weatherChart.destroy();
        weatherOutput.innerHTML = '<div id="weather-chart"></div>';

        weatherChart = Highcharts.chart("weather-chart", {
            chart: {
                height: 320,
                zoomType: "x",
                style: { fontFamily: "inherit" }
            },
            time: { useUTC: true },
            title: { text: "Zürich – nächste 5 Tage", style: { fontSize: "1rem" } },
            credits: { enabled: false },
            accessibility: { enabled: false },
            xAxis: {
                type: "datetime",
                tickInterval: 24 * 3600 * 1000,
                dateTimeLabelFormats: { day: "%a %e.%m." },
                crosshair: true
            },
            yAxis: [
                {   // 0: Temperatur (links)
                    title: { text: "Temperatur (°C)" },
                    labels: { format: "{value}°" }
                },
                {   // 1: Niederschlag (rechts)
                    title: { text: "Niederschlag (mm)" },
                    labels: { format: "{value}" },
                    opposite: true,
                    min: 0,
                    allowDecimals: true
                }
            ],
            tooltip: {
                shared: true,
                xDateFormat: "%A, %e.%m. %H:%M Uhr"
            },
            legend: { enabled: true },
            plotOptions: {
                column: { pointPadding: 0, groupPadding: 0, borderWidth: 0 },
                series: { marker: { enabled: false } }
            },
            series: [
                {
                    name: "Niederschlag",
                    type: "column",
                    yAxis: 1,
                    data: rainData,
                    color: "#4a90d9",
                    tooltip: { valueSuffix: " mm" }
                },
                {
                    name: "Temperatur",
                    type: "spline",
                    yAxis: 0,
                    data: tempData,
                    color: "#d9534f",
                    zIndex: 2,
                    tooltip: { valueSuffix: " °C" }
                }
            ]
        });
    } catch (error) {
        weatherOutput.innerHTML = '<div class="alert alert-danger">Das Wetter konnte nicht geladen werden.</div>';
        console.error(error);
    }
}


// ---------- Stromtankstellen ----------
const STATIONS_URL =
    "https://data.geo.admin.ch/ch.bfe.ladestellen-elektromobilitaet/data/ch.bfe.ladestellen-elektromobilitaet.json";

const stationsOutput = document.getElementById("stations-output");

// Entfernung zwischen zwei Koordinaten in km (Haversine-Formel)
function distanceKm(lat1, lon1, lat2, lon2) {
    const R = 6371; // Erdradius in km
    const toRad = (deg) => (deg * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Alle Ladestationen laden und pro Standort zusammenfassen (wird nur einmal geladen)
let stationsCache = null;

async function fetchStations() {
    if (stationsCache) return stationsCache;

    const response = await fetch(STATIONS_URL);

    if (!response.ok) {
        throw new Error("HTTP-Fehler: " + response.status);
    }

    const data = await response.json();
    const records = data.EVSEData[0].EVSEDataRecord;

    // Mehrere Ladepunkte am gleichen Standort zu einer Station zusammenfassen
    const stations = new Map();

    for (const rec of records) {
        // Koordinaten stehen als Text: "47.498072 7.558353"
        const [lat, lon] = rec.GeoCoordinates.Google.split(" ").map(parseFloat);

        // Einträge ohne gültige Koordinaten ("None None") überspringen
        if (Number.isNaN(lat) || Number.isNaN(lon)) continue;

        const key = rec.GeoCoordinates.Google;

        if (stations.has(key)) {
            stations.get(key).points++;
        } else {
            const nameObj = rec.ChargingStationNames.find((n) => n.lang === "de")
                || rec.ChargingStationNames[0];

            stations.set(key, {
                name: nameObj ? nameObj.value : "Ladestation",
                address: `${rec.Address.Street}, ${rec.Address.PostalCode} ${rec.Address.City}`,
                plz: String(rec.Address.PostalCode).trim(),
                lat,
                lon,
                points: 1,
            });
        }
    }

    stationsCache = [...stations.values()];
    return stationsCache;
}

// Die 5 nächsten Stationen zu einem Punkt anzeigen 
let shownStations = [];   // die aktuell angezeigten Stationen (für den Klick auf die Karte)

function renderNearest(stations, lat, lon, hint = "") {
    shownStations = stations
        .map((s) => ({ ...s, km: distanceKm(lat, lon, s.lat, s.lon) }))
        .sort((a, b) => a.km - b.km)
        .slice(0, 5);

    stationsOutput.innerHTML = `
        ${hint}
        <p class="small text-secondary mb-2">Klicke auf eine Station, um sie auf der Karte zu zeigen.</p>
        <ul class="list-group">
            ${shownStations.map((s, i) => `
                <li class="list-group-item list-group-item-action" data-index="${i}"
                    role="button" tabindex="0" style="cursor: pointer;">
                    <div class="d-flex justify-content-between">
                        <strong>${s.name}</strong>
                        <span class="badge text-bg-secondary">${s.km.toFixed(1)} km</span>
                    </div>
                    <small class="text-secondary">${s.address} · ${s.points} Ladepunkt(e)</small>
                </li>`).join("")}
        </ul>`;
}

// Klick (oder Enter/Leertaste) auf eine Station: Standort auf der Karte anzeigen
function showStationOnMap(event) {
    const item = event.target.closest("li[data-index]");
    if (!item) return;

    const s = shownStations[Number(item.dataset.index)];

    // Popup als DOM-Element bauen, damit Namen nicht als HTML gedeutet werden
    const popup = document.createElement("div");
    const title = document.createElement("strong");
    title.textContent = s.name;
    popup.append(title, document.createElement("br"), s.address);

    showOnMap(s.lat, s.lon, popup, STATION_ZOOM);
}

// Ein einziger Listener am Container reicht, auch wenn die Liste neu gerendert wird
stationsOutput.addEventListener("click", showStationOnMap);
stationsOutput.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();   // Leertaste soll nicht scrollen
        showStationOnMap(event);
    }
});

const spinnerHtml = '<div class="text-center"><div class="spinner-border" role="status"></div></div>';

// ---------- Suche nach PLZ ----------
const plzInput = document.getElementById("stations-plz");
const plzBtn = document.getElementById("stations-plz-btn");

// Koordinaten (WGS84) über die swisstopo-Suche ermitteln
// origins legt fest, was gesucht wird (z. B. "zipcode" oder "gg25,zipcode,gazetteer")
// Liefert { lat, lon, label } oder null, wenn nichts gefunden wurde
async function geocode(searchText, origins) {
    const url =
        "https://api3.geo.admin.ch/rest/services/api/SearchServer" +
        `?searchText=${encodeURIComponent(searchText)}&type=locations&origins=${origins}&sr=4326&limit=1`;

    const response = await fetch(url);

    if (!response.ok) {
        throw new Error("HTTP-Fehler: " + response.status);
    }

    const data = await response.json();   // { results: [{ attrs: { lat, lon, label, ... } }] }

    if (!data.results || data.results.length === 0) return null;

    const { lat, lon, label } = data.results[0].attrs;
    // Das Label enthält HTML-Tags (z. B. <b>), diese entfernen wir
    return { lat, lon, label: String(label || "").replace(/<[^>]*>/g, "") };
}

// PLZ-Suche: nur nach Postleitzahlen suchen
const geocodePlz = (plz) => geocode(plz, "zipcode");

async function searchStationsByPlz() {
    const plz = plzInput.value.trim();

    // Eingabe prüfen: Schweizer PLZ sind 4-stellig
    if (!/^\d{4}$/.test(plz)) {
        stationsOutput.innerHTML = '<div class="alert alert-warning">Bitte eine 4-stellige PLZ eingeben.</div>';
        return;
    }

    stationsOutput.innerHTML = spinnerHtml;

    try {
        // Koordinaten der PLZ bei swisstopo abfragen und Ladestationen parallel laden
        const [place, stations] = await Promise.all([
            geocodePlz(plz),
            fetchStations(),
        ]);

        if (!place) {
            stationsOutput.innerHTML = `<div class="alert alert-warning">Die PLZ ${plz} wurde nicht gefunden.</div>`;
            return;
        }

        renderNearest(stations, place.lat, place.lon, `<p class="small text-secondary mb-2">Nächste Ladestationen ab PLZ ${plz}</p>`);
    } catch (error) {
        stationsOutput.innerHTML = '<div class="alert alert-danger">Die Ladestationen konnten nicht geladen werden.</div>';
        console.error(error);
    }
}

plzBtn.addEventListener("click", searchStationsByPlz);

// Mit Enter im Eingabefeld suchen
plzInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") searchStationsByPlz();
});

// ---------- Karte ----------
const MAP_ZOOM = 14;       // Zoom bei der Ortssuche
const STATION_ZOOM = 16;   // Zoom bei einer Ladestation (näher)

const mapInput = document.getElementById("map-input");
const mapBtn = document.getElementById("map-btn");
const mapMessage = document.getElementById("map-message");
const mapDiv = document.getElementById("map");
let map = null;          // wird bei der ersten erfolgreichen Suche erstellt
let mapMarker = null;    // aktueller Marker, wird bei jeder Suche ersetzt

// Karte anzeigen, auf einen Punkt zentrieren und dort einen Marker setzen
// popupContent: Text oder DOM-Element, das beim Klick auf den Marker erscheint
function showOnMap(lat, lon, popupContent, zoom = MAP_ZOOM) {
    mapMessage.innerHTML = "";

    // Karte sichtbar machen (Leaflet braucht dafür einen sichtbaren Container)
    mapDiv.classList.remove("d-none");

    if (map === null) {
        map = L.map("map");

        // Kartenkacheln von swisstopo (Geoportal des Bundes)
        L.tileLayer(
            "https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.pixelkarte-farbe/default/current/3857/{z}/{x}/{y}.jpeg",
            {
                maxZoom: 18,
                attribution: '&copy; <a href="https://www.swisstopo.admin.ch/">swisstopo</a>',
            }
        ).addTo(map);
    } else {
        // Karte wurde gerade eingeblendet: Grösse neu berechnen
        map.invalidateSize();
    }

    // Zentrieren und Marker setzen (der alte Marker wird entfernt)
    map.setView([lat, lon], zoom);

    if (mapMarker) mapMarker.remove();
    mapMarker = L.marker([lat, lon]).addTo(map).bindPopup(popupContent);

    // Karte ins Sichtfeld scrollen (wichtig auf kleinen Bildschirmen)
    mapDiv.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

async function searchPlace() {
    const query = mapInput.value.trim();

    if (query === "") {
        mapMessage.innerHTML = '<div class="alert alert-warning">Bitte einen Ort eingeben.</div>';
        return;
    }

    mapMessage.innerHTML = spinnerHtml;

    try {
        // Gemeinden, PLZ und Ortsnamen durchsuchen
        const place = await geocode(query, "gg25,zipcode,gazetteer");

        if (!place) {
            // textContent statt innerHTML, damit die Eingabe nicht als HTML gedeutet wird
            mapMessage.innerHTML = '<div class="alert alert-warning"></div>';
            mapMessage.firstChild.textContent = `Der Ort «${query}» wurde nicht gefunden.`;
            return;
        }

        showOnMap(place.lat, place.lon, place.label || query);
    } catch (error) {
        mapMessage.innerHTML = '<div class="alert alert-danger">Die Karte konnte nicht geladen werden.</div>';
        console.error(error);
    }
}

mapBtn.addEventListener("click", searchPlace);

// Mit Enter im Eingabefeld suchen
mapInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") searchPlace();
});

// ---------- Anzeigen / Ausblenden (Toggle) ----------
// Erster Klick: laden und anzeigen. Zweiter Klick: wieder ausblenden.
function makeToggle(button, output, load, hide) {
    let busy = false;   // Klicks während des Ladens ignorieren

    button.addEventListener("click", async () => {
        if (busy) return;

        // Es wird gerade etwas angezeigt -> ausblenden
        if (output.innerHTML.trim() !== "") {
            hide();
            return;
        }

        busy = true;
        try {
            await load();
        } finally {
            busy = false;
        }
    });
}

makeToggle(catBtn, catOutput, loadCat, () => {
    catOutput.innerHTML = "";
});

makeToggle(btcBtn, btcOutput, loadBitcoin, () => {
    btcOutput.innerHTML = "";
});

makeToggle(weatherBtn, weatherOutput, loadWeather, () => {
    if (weatherChart) {
        weatherChart.destroy();
        weatherChart = null;
    }
    weatherOutput.innerHTML = "";
});

// ---------- Höhe der Navigation (bleibt beim Scrollen oben sichtbar) ----------
const header = document.querySelector("header");

function updateHeaderHeight() {
    document.documentElement.style.setProperty("--header-h", header.offsetHeight + "px");
}
updateHeaderHeight();
window.addEventListener("resize", updateHeaderHeight);


// ---------- Scroll-Bühne: Karten-Paare ein- und ausblenden ----------
gsap.registerPlugin(ScrollTrigger);

let stageReady = false;

function initFeatureStage() {
    if (stageReady) return;   // nur einmal aufbauen
    stageReady = true;

    const stage = document.querySelector(".features-stage");
    const panels = gsap.utils.toArray(".stage-panel");

    // Eine einzige Timeline, die an die Scrollposition gekoppelt ist
    const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
            trigger: stage,
            start: () => "top " + header.offsetHeight,   // Bühne klebt direkt unter der Navigation
            end: "bottom bottom",
            scrub: true
        }
    });

    panels.forEach((panel, i) => {
        const isLast = i === panels.length - 1;

        // 1) einblenden
        tl.fromTo(panel, { autoAlpha: 0, y: 60 }, { autoAlpha: 1, y: 0, duration: 1 });

        // 2) stehen bleiben (hier kann man auf die Buttons klicken)
        tl.to({}, { duration: 3 });

        // 3) ausblenden (das letzte Paar, die Karte, bleibt bis zum Ende stehen)
        if (!isLast) {
            tl.to(panel, { autoAlpha: 0, y: -60, duration: 1 });
        }
    });
}


// ---------- Navigation ----------
const views = document.querySelectorAll("main > section");
const navLinks = document.querySelectorAll("[data-view]");

function showView(name) {
    views.forEach((v) => v.classList.toggle("d-none", v.id !== "view-" + name));

    navLinks.forEach((l) => {
        if (l.classList.contains("nav-link")) {
            l.classList.toggle("active", l.dataset.view === name);
        }
    });

    // Karte und Chart nach dem Einblenden neu an die Grösse anpassen
    if (name === "features") {
        if (map) map.invalidateSize();
        if (weatherChart) weatherChart.reflow();

        window.scrollTo(0, 0);      // immer oben starten
        initFeatureStage();
        ScrollTrigger.refresh();
    }
}

navLinks.forEach((link) => {
    link.addEventListener("click", (event) => {
        event.preventDefault();
        showView(link.dataset.view);
    });
});

// ---------- To-Do-Liste ----------
const TODO_KEY = "todos";
const todoForm = document.getElementById("todo-form");
const todoInput = document.getElementById("todo-input");
const todoList = document.getElementById("todo-list");
let todos = [];   // { id, text, done }

function saveTodos() {
    localStorage.setItem(TODO_KEY, JSON.stringify(todos));
}

function renderTodos() {
    todoList.innerHTML = "";

    for (const t of todos) {
        const li = document.createElement("li");
        li.className = "list-group-item d-flex align-items-center gap-2";
        li.dataset.id = t.id;   // wichtig für spätere GSAP-Animationen

        const check = document.createElement("input");
        check.type = "checkbox";
        check.className = "form-check-input mt-0";
        check.checked = t.done;
        check.setAttribute("aria-label", "Erledigt");

        const text = document.createElement("span");
        text.className = "flex-grow-1" + (t.done ? " text-decoration-line-through text-secondary" : "");
        text.textContent = t.text;   // textContent: Eingaben werden nicht als HTML gedeutet

        const del = document.createElement("button");
        del.className = "btn btn-sm btn-outline-danger";
        del.dataset.action = "delete";
        del.setAttribute("aria-label", "Löschen");
        del.textContent = "✕";

        li.append(check, text, del);
        todoList.append(li);
    }
}

function initTodos() {
    const saved = localStorage.getItem(TODO_KEY);

    if (saved) {
        // alte Beispielaufgaben (IDs 1–5) entfernen
        todos = JSON.parse(saved).filter((t) => t.id > 5);
        saveTodos();
    }
    renderTodos();
}

todoForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const text = todoInput.value.trim();
    if (text === "") return;

    const todo = { id: Date.now(), text, done: false };
    todos.push(todo);
    saveTodos();
    renderTodos();
    todoInput.value = "";

    // GSAP später, z. B.:
    // gsap.from(`[data-id="${todo.id}"]`, { opacity: 0, y: -20, duration: 0.4 });
});

todoList.addEventListener("click", (event) => {
    const li = event.target.closest("li[data-id]");
    if (!li) return;
    const id = Number(li.dataset.id);

    if (event.target.dataset.action === "delete") {
        // GSAP später: gsap.to(li, { opacity: 0, x: 50, duration: 0.3, onComplete: ... })
        todos = todos.filter((t) => t.id !== id);
    } else if (event.target.type === "checkbox") {
        const todo = todos.find((t) => t.id === id);
        todo.done = event.target.checked;
    } else {
        return;
    }
    saveTodos();
    renderTodos();
});

initTodos();

// ---------- Bewerbungsformular: Senden mit fetch ----------
// Der Browser prüft die Felder (required, pattern usw.) bevor das submit-Ereignis ausgelöst wird.
// Hier kommen also nur gültige Formulare an.
const bewerbungForm = document.getElementById("bewerbung-form");
const bewerbungBtn = document.getElementById("bewerbung-btn");
const bewerbungMessage = document.getElementById("bewerbung-message");

bewerbungForm.addEventListener("submit", async (event) => {
    event.preventDefault();   // Seite nicht verlassen, die Antwort zeigen wir selbst an

    // Doppelklicks verhindern und Ladezustand zeigen
    bewerbungBtn.disabled = true;
    bewerbungMessage.innerHTML = spinnerHtml;

    try {
        // FormData enthält alle Felder inkl. PDF (multipart/form-data wird automatisch gesetzt)
        const response = await fetch(bewerbungForm.action, {
            method: "POST",
            body: new FormData(bewerbungForm)
        });

        if (!response.ok) {
            throw new Error("HTTP-Fehler: " + response.status);
        }

        bewerbungMessage.innerHTML =
            '<div class="alert alert-success" role="alert">' +
            '<strong>Vielen Dank!</strong> Deine Bewerbung ist bei uns eingegangen.</div>';
        bewerbungForm.reset();   // Felder leeren
    } catch (error) {
        bewerbungMessage.innerHTML =
            '<div class="alert alert-danger" role="alert">' +
            'Deine Bewerbung konnte nicht gesendet werden. Bitte versuche es später noch einmal.</div>';
        console.error(error);
    } finally {
        bewerbungBtn.disabled = false;
        // Meldung ins Sichtfeld scrollen (wichtig auf kleinen Bildschirmen)
        bewerbungMessage.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
});

// Animationen mit GSAP. Muss nach app.js geladen werden.
(() => {
    // Wer im System "Bewegung reduzieren" eingestellt hat, bekommt keine Animationen
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    // Von "from" zum normalen Zustand animieren, danach die Inline-Styles wieder entfernen
    function reveal(targets, from, extra = {}) {
        gsap.fromTo(targets,
            { opacity: 0, ...from },
            { opacity: 1, x: 0, y: 0, scale: 1, duration: 0.5, ease: "power3.out",
              overwrite: true, clearProps: "opacity,transform", ...extra });
    }

    // ---------- Seitenwechsel: Inhalte erscheinen nacheinander ----------
    function enterView(name) {
        const view = document.getElementById("view-" + name);
        const parts = view.querySelectorAll(".page-title, .todo-add, #todo-list, .tile, .form-section, .form-actions");
        reveal(parts, { y: 28 }, { stagger: 0.07 });
    }

    document.querySelectorAll("[data-view]").forEach((link) => {
        link.addEventListener("click", () => enterView(link.dataset.view));
    });

    // Beim ersten Laden: Seitenleiste und Startseite
    reveal(".brand, .side .nav-link", { x: -20 }, { stagger: 0.08 });
    enterView("start");

    // ---------- To-Do: neue Aufgabe fällt in die Liste ----------
    const list = document.getElementById("todo-list");

    document.getElementById("todo-form").addEventListener("submit", () => {
        if (list.lastElementChild) {
            reveal(list.lastElementChild, { y: -24, scale: 0.95 }, { ease: "back.out(1.7)" });
        }
    });

    // ---------- To-Do: Aufgabe rutscht beim Löschen hinaus ----------
    let deleteNow = false;

    // "true" = dieser Listener läuft vor dem Lösch-Code in app.js
    list.addEventListener("click", (event) => {
        const button = event.target.closest('[data-action="delete"]');
        if (!button || deleteNow) return;

        event.stopPropagation();   // noch nicht löschen
        const item = button.closest("li");
        const id = item.dataset.id;

        gsap.to(item, {
            opacity: 0, x: 80, duration: 0.3, ease: "power2.in",
            onComplete: () => {
                deleteNow = true;   // jetzt darf app.js wirklich löschen
                list.querySelector(`li[data-id="${id}"] [data-action="delete"]`)?.click();
                deleteNow = false;
            }
        });
    }, true);

    // ---------- Features: geladene Inhalte blenden weich ein ----------
    const observer = new MutationObserver((changes) => {
        changes.forEach(({ target }) => {
            if (target.children.length) reveal(target.children, { y: 16 }, { stagger: 0.06 });
        });
    });

    ["cat-output", "btc-output", "weather-output", "stations-output", "map-message"].forEach((id) => {
        observer.observe(document.getElementById(id), { childList: true });
    });
})();

// Features seitwärts scrollen (GSAP ScrollTrigger). Muss nach app.js geladen werden.
(() => {
    const section = document.getElementById("view-features");
    const track = section.querySelector(".tiles");
    let media = null;

    function startSideways() {
        media = gsap.matchMedia();

        // Nur auf grossen Bildschirmen und wenn Bewegung erlaubt ist
        media.add("(min-width: 992px) and (prefers-reduced-motion: no-preference)", () => {
            section.classList.add("sideways");
            if (weatherChart) weatherChart.reflow();

            // So weit muss die Reihe nach links wandern
            const distance = () => Math.max(0, track.scrollWidth - section.clientWidth);

            const tween = gsap.to(track, {
                x: () => -distance(),
                ease: "none",
                scrollTrigger: {
                    trigger: section,
                    start: "top top",
                    end: () => "+=" + distance(),
                    pin: true,          // Bereich bleibt stehen, während man scrollt
                    scrub: 0.5,
                    invalidateOnRefresh: true
                }
            });

            // Mit der Tabulator-Taste angesteuerte Kacheln ins Bild holen
            const showFocused = (event) => {
                const tile = event.target.closest(".tile");
                if (!tile || !event.target.matches(":focus-visible")) return;
                const offset = Math.min(tile.offsetLeft - track.offsetLeft, distance());
                window.scrollTo(0, tween.scrollTrigger.start + offset);
            };
            track.addEventListener("focusin", showFocused);

            return () => {   // Aufräumen
                track.removeEventListener("focusin", showFocused);
                section.classList.remove("sideways");
                if (weatherChart) weatherChart.reflow();
            };
        });
    }

    document.querySelectorAll("[data-view]").forEach((link) => {
        link.addEventListener("click", () => {
            // Beim Seitenwechsel alles zurücksetzen, sonst bleibt unten leerer Platz
            media?.revert();
            media = null;
            window.scrollTo(0, 0);

            if (link.dataset.view === "features") startSideways();
        });
    });
})();

// Zusätzliche Effekte mit GSAP. Muss nach app.js geladen werden.
(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const random = gsap.utils.random;

    function create(className, parent = document.body) {
        const el = document.createElement("span");
        el.className = className;
        el.setAttribute("aria-hidden", "true");
        parent.append(el);
        return el;
    }

    // ---------- 1. Schwebende Blasen im Hintergrund ----------
    for (let i = 0; i < 9; i++) {
        const bubble = create("bubble");
        const size = random(40, 180);
        Object.assign(bubble.style, {
            width: size + "px",
            height: size + "px",
            left: random(0, 95) + "vw",
            top: random(0, 90) + "vh",
            background: i % 2 ? "#ffe58a" : "#f8bfd4"
        });
        gsap.to(bubble, {
            x: random(-80, 80), y: random(-100, 100),
            duration: random(7, 14), ease: "sine.inOut", repeat: -1, yoyo: true
        });
    }

    // ---------- 2. Titel: Buchstaben hüpfen nacheinander herein ----------
    document.querySelectorAll(".page-title").forEach((title) => {
        const words = title.textContent.trim().split(" ");
        title.setAttribute("aria-label", words.join(" "));
        title.textContent = "";

        words.forEach((word) => {
            const wrapper = create("word", title);
            [...word].forEach((char) => (create("letter", wrapper).textContent = char));
            title.append(" ");
        });
    });

    function animateTitle(name) {
        gsap.fromTo(`#view-${name} .letter`,
            { y: 40, rotation: () => random(-30, 30), opacity: 0 },
            { y: 0, rotation: 0, opacity: 1, duration: 0.7, ease: "back.out(2.5)",
              stagger: 0.03, overwrite: true });
    }

    document.querySelectorAll("[data-view]").forEach((link) => {
        link.addEventListener("click", () => animateTitle(link.dataset.view));
    });
    animateTitle("start");

    // ---------- 3. Knöpfe: wachsen beim Darüberfahren, federn beim Klick ----------
    document.querySelectorAll(".btn, .side .nav-link, .brand").forEach((button) => {
        const scaleTo = (scale, ease = "power2.out") =>
            gsap.to(button, { scale, duration: 0.35, ease, overwrite: "auto" });

        button.addEventListener("pointerenter", () => scaleTo(1.08, "back.out(3)"));
        button.addEventListener("pointerleave", () => scaleTo(1));
        button.addEventListener("pointerdown", () => scaleTo(0.92));
        button.addEventListener("pointerup", () => scaleTo(1.08, "elastic.out(1, 0.4)"));
    });

    // ---------- 4. Kacheln neigen sich zur Maus (nur mit Maus) ----------
    if (window.matchMedia("(hover: hover)").matches) {
        document.querySelectorAll(".tile").forEach((tile) => {
            if (tile.querySelector("#map")) return;   // Karte soll ruhig bleiben

            const tilt = (rotationX, rotationY, y) =>
                gsap.to(tile, { rotationX, rotationY, y, transformPerspective: 900,
                                duration: 0.4, overwrite: "auto" });

            tile.addEventListener("pointermove", (event) => {
                const box = tile.getBoundingClientRect();
                const x = (event.clientX - box.left) / box.width - 0.5;
                const y = (event.clientY - box.top) / box.height - 0.5;
                tilt(y * -5, x * 5, -6);
            });
            tile.addEventListener("pointerleave", () => tilt(0, 0, 0));
        });
    }

    // ---------- 5. Konfetti ----------
    function burst(element, symbols, count = 22) {
        const box = element.getBoundingClientRect();

        for (let i = 0; i < count; i++) {
            const particle = create("particle");
            particle.textContent = gsap.utils.random(symbols);
            particle.style.left = box.left + box.width / 2 + "px";
            particle.style.top = box.top + box.height / 2 + "px";
            particle.style.fontSize = random(14, 32) + "px";
            particle.style.color = gsap.utils.random(["#a83e69", "#f08cb0", "#f2c500"]);

            gsap.timeline({ onComplete: () => particle.remove() })
                .to(particle, { x: random(-160, 160), y: random(-180, -40),
                                rotation: random(-180, 180), duration: 0.6, ease: "power3.out" })
                .to(particle, { y: "+=220", opacity: 0, duration: 0.8, ease: "power2.in" });
        }
    }

    // Aufgabe abgehakt ("true": vor dem neu Zeichnen der Liste in app.js)
    document.getElementById("todo-list").addEventListener("click", (event) => {
        if (event.target.type === "checkbox" && event.target.checked) {
            burst(event.target, ["●", "♥", "★"]);
        }
    }, true);

    // Pinguine suchen: Pinguine fliegen
    const penguinLink = document.querySelector('a[href*="pinguine"]');
    penguinLink.addEventListener("click", () => burst(penguinLink, ["🐧"], 18));

    // Bewerbung erfolgreich gesendet
    const message = document.getElementById("bewerbung-message");
    new MutationObserver(() => {
        if (message.querySelector(".alert-success")) burst(message, ["●", "♥", "★"], 60);
    }).observe(message, { childList: true });

    // ---------- 6. Fortschrittsbalken beim Scrollen ----------
    const line = create("progress-line");

    function updateLine() {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        gsap.to(line, { scaleX: max > 0 ? window.scrollY / max : 0, duration: 0.2, overwrite: true });
    }
    window.addEventListener("scroll", updateLine, { passive: true });
})();