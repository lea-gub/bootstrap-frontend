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