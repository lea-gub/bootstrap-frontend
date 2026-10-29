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

catBtn.addEventListener("click", loadCat);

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

btcBtn.addEventListener("click", loadBitcoin);

// ---------- Wetter ----------
const LAT = 47.3769;
const LON = 8.5417;

const weatherBtn = document.getElementById("weather-btn");
const weatherOutput = document.getElementById("weather-output");

async function loadWeather() {
    weatherOutput.innerHTML = '<div class="spinner-border" role="status"></div>';

    // Die Konstanten werden direkt in die URL eingesetzt
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&forecast_days=1&timezone=Europe/Zurich`;

    try {
        const response = await fetch(url);

        if (!response.ok) {
            throw new Error("HTTP-Fehler: " + response.status);
        }

        const data = await response.json();

        // Die Werte stehen in Arrays, bei forecast_days=1 gibt es nur Index 0
        const tmax = Math.round(data.daily.temperature_2m_max[0]);
        const tmin = Math.round(data.daily.temperature_2m_min[0]);
        const rain = data.daily.precipitation_sum[0].toFixed(1);

        weatherOutput.innerHTML = `
            <p class="mb-1"><strong>Ort:</strong> Zürich, CH</p>
            <p class="text-secondary mb-0">
                Heute: Tmax ${tmax}°C, Tmin ${tmin}°C, Niederschlag ${rain} mm
            </p>`;
    } catch (error) {
        weatherOutput.innerHTML = '<div class="alert alert-danger">Das Wetter konnte nicht geladen werden.</div>';
        console.error(error);
    }
}

weatherBtn.addEventListener("click", loadWeather);

// ---------- Stromtankstellen ----------
const WINT_LAT = 47.4988;  // Winterthur (hardcoded)
const WINT_LON = 8.7237;

const STATIONS_URL =
    "https://data.geo.admin.ch/ch.bfe.ladestellen-elektromobilitaet/data/ch.bfe.ladestellen-elektromobilitaet.json";

const stationsBtn = document.getElementById("stations-btn");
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

async function loadStations() {
    stationsOutput.innerHTML = '<div class="text-center"><div class="spinner-border" role="status"></div></div>';

    try {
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
                    km: distanceKm(WINT_LAT, WINT_LON, lat, lon),
                    points: 1,
                });
            }
        }

        // Nach Entfernung sortieren und die 5 nächsten nehmen
        const nearest = [...stations.values()]
            .sort((a, b) => a.km - b.km)
            .slice(0, 5);

        stationsOutput.innerHTML = `
            <ul class="list-group">
                ${nearest.map((s) => `
                    <li class="list-group-item">
                        <div class="d-flex justify-content-between">
                            <strong>${s.name}</strong>
                            <span class="badge text-bg-secondary">${s.km.toFixed(1)} km</span>
                        </div>
                        <small class="text-secondary">${s.address} · ${s.points} Ladepunkt(e)</small>
                    </li>`).join("")}
            </ul>`;
    } catch (error) {
        stationsOutput.innerHTML = '<div class="alert alert-danger">Die Ladestationen konnten nicht geladen werden.</div>';
        console.error(error);
    }
}

stationsBtn.addEventListener("click", loadStations);

// ---------- Karte ----------
// Die Konstanten WINT_LAT und WINT_LON sind schon im Block "Stromtankstellen" definiert
const MAP_ZOOM = 14;

const mapBtn = document.getElementById("map-btn");
const mapDiv = document.getElementById("map");
let map = null;   // wird beim ersten Klick erstellt

function toggleMap() {
    mapDiv.classList.toggle("d-none");
    const isOpen = !mapDiv.classList.contains("d-none");
    mapBtn.textContent = isOpen ? "Schliessen" : "Öffnen";

    if (!isOpen) return;

    if (map === null) {
        // Karte erstellen und auf Winterthur zentrieren
        map = L.map("map").setView([WINT_LAT, WINT_LON], MAP_ZOOM);

        // Kartenkacheln von swisstopo (Geoportal des Bundes)
        L.tileLayer(
            "https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.pixelkarte-farbe/default/current/3857/{z}/{x}/{y}.jpeg",
            {
                maxZoom: 18,
                attribution: '&copy; <a href="https://www.swisstopo.admin.ch/">swisstopo</a>',
            }
        ).addTo(map);

        // Marker am Zentrum
        L.marker([WINT_LAT, WINT_LON]).addTo(map).bindPopup("Winterthur");
    } else {
        // Karte war versteckt: Grösse neu berechnen
        map.invalidateSize();
    }
}

mapBtn.addEventListener("click", toggleMap);