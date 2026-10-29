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