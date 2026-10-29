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