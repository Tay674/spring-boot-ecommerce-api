let registrierungsModus = false;

function escapeHtml(text) {
    if (text === null || text === undefined) return '';
    return String(text)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, "\\'");

}

function zeigeToast(text, fehler = false) {
    const t = document.getElementById('toast');
    t.textContent = text;
    t.style.background = fehler ? '#dc2626' : '#0f172a';
    t.style.display = 'block';
    setTimeout(() => { t.style.display = 'none'; }, 3200);
}

function getToken() { return localStorage.getItem('nrtb_token'); }
function getUsername() { return localStorage.getItem('nrtb_user'); }
function getRolle() { return localStorage.getItem('nrtb_rolle'); }

function authHeaders() {
    const token = getToken();
    return token
        ? { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token }
        : { 'Content-Type': 'application/json' };
}

function authModusWechseln() {
    registrierungsModus = !registrierungsModus;
    document.getElementById('authTitel').textContent = registrierungsModus ? 'Registrieren' : 'Anmelden';
    document.getElementById('authBtn').textContent = registrierungsModus ? 'Konto erstellen' : 'Einloggen';
    document.getElementById('authSwitchText').textContent = registrierungsModus
        ? 'Bereits ein Konto? Zum Login' : 'Noch kein Konto? Jetzt registrieren';
    document.getElementById('authEmail').classList.toggle('hidden', !registrierungsModus);
}

async function authAbsenden() {
    const username = document.getElementById('authUsername').value.trim();
    const email = document.getElementById('authEmail').value.trim();
    const password = document.getElementById('authPassword').value;

    const url = registrierungsModus ? '/api/auth/register' : '/api/auth/login';
    const body = registrierungsModus ? { username, email, password } : { username, password };

    const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
    });

    const daten = await res.json();
    if (res.ok) {
        localStorage.setItem('nrtb_token', daten.token);
        localStorage.setItem('nrtb_user', daten.username);
        localStorage.setItem('nrtb_rolle', daten.rolle);
        zeigeToast('Willkommen bei NothingRealToBuy, ' + daten.username + '!');
        ansichtAktualisieren();
    } else {
        zeigeToast(daten.fehler || daten.username || daten.email || daten.password || 'Anmeldung fehlgeschlagen', true);
    }
}

function ausloggen() {
    localStorage.removeItem('nrtb_token');
    localStorage.removeItem('nrtb_user');
    localStorage.removeItem('nrtb_rolle');
    zeigeToast('Erfolgreich abgemeldet');
    ansichtAktualisieren();
}

function ansichtAktualisieren() {
    const eingeloggt = !!getToken();
    const istAdmin = getRolle() === 'ADMIN';

    document.getElementById('authPanel').classList.toggle('hidden', eingeloggt);
    document.getElementById('warenkorbPanel').classList.toggle('hidden', !eingeloggt);
    document.getElementById('bestellungenPanel').classList.toggle('hidden', !eingeloggt);
    document.getElementById('adminPanel').classList.toggle('hidden', !istAdmin);
    document.getElementById('adminBestellungenPanel').classList.toggle('hidden', !istAdmin);


    const nav = document.getElementById('userNav');
    if (eingeloggt) {

        if (istAdmin) {
         ladeAlleBestellungen();
                }

        nav.innerHTML =
            '<span>Hallo, <strong>' + escapeHtml(getUsername()) + '</strong> (' + escapeHtml(getRolle()) + ')</span>' +
            '<button class="btn-outline" onclick="ausloggen()">Abmelden</button>';
        ladeWarenkorb();
        ladeBestellungen();
    } else {
        nav.innerHTML = '<a href="/swagger-ui.html" target="_blank" style="color:#94a3b8; font-size:13px;">API-Docs</a>';
    }
    ladeProdukte();
}

async function ladeProdukte() {
    const suche = document.getElementById('suchFeld').value.trim();
    const url = suche ? '/api/produkte?size=50&suche=' + encodeURIComponent(suche) : '/api/produkte?size=50';
    const res = await fetch(url);
    const page = await res.json();
    geladeneProdukte = page.content;
    produkteFilternUndRendern();
}

function renderProduktGrid(produkteListe) {
    const grid = document.getElementById('produktGrid');
    grid.innerHTML = '';

    const istAdmin = getRolle() === 'ADMIN';
    const fallbackSvg = "data:image/svg+xml;utf8,<svg xmlns='http://w3.org' width='300' height='160' viewBox='0 0 300 160'><rect width='300' height='160' fill='%23e2e8f0'/><text x='50%' y='50%' dominant-baseline='middle' text-anchor='middle' fill='%2364748b' font-family='sans-serif' font-size='16'>NothingRealToBuy</text></svg>";

    produkteListe.forEach(p => {
        const card = document.createElement('div');
        card.className = 'produkt-card';
        const ausverkauft = p.lagerbestand <= 0;
        const wenigBestand = p.lagerbestand > 0 && p.lagerbestand <= 5;
        const imAngebot = p.alterPreis && Number(p.alterPreis) > Number(p.preis);

        const badgeClass = ausverkauft ? 'badge-out' : (wenigBestand ? 'badge-low' : 'badge-ok');
        const badgeText = ausverkauft ? 'Ausverkauft'
            : (wenigBestand ? 'Nur noch ' + p.lagerbestand + ' Stück!' : 'Auf Lager (' + p.lagerbestand + ')');

        const saleHtml = imAngebot ? '<span class="sale-badge">SALE</span>' : '';
        const preisHtml = imAngebot
            ? '<span class="alter-preis">' + Number(p.alterPreis).toFixed(2) + ' €</span>' + Number(p.preis).toFixed(2) + ' €'
            : Number(p.preis).toFixed(2) + ' €';

        const adminButtons = istAdmin
            ? '<div class="admin-card-actions">' +
                  '<button class="btn-outline-dark" onclick="produktBearbeitenStarten(' + Number(p.id) + ')">Bearbeiten</button>' +
                  '<button class="btn-danger" onclick="produktLoeschen(' + Number(p.id) + ', \'' + escapeHtml(p.name) + '\')">Löschen</button>' +
              '</div>'
            : '';

        const bildSrc = (p.bildUrl && p.bildUrl.trim() !== '') ? escapeHtml(p.bildUrl) : fallbackSvg;

        card.innerHTML =
            '<div>' +
                '<div class="produkt-img-wrap">' +
                    saleHtml +
                    '<img src="' + bildSrc + '" alt="' + escapeHtml(p.name) + '" onerror="this.src=\'' + fallbackSvg + '\'">' +
                    '<span class="lager-badge ' + badgeClass + '">' + badgeText + '</span>' +
                '</div>' +
                '<h3>' + escapeHtml(p.name) + '</h3>' +
                '<p>' + escapeHtml(p.beschreibung || 'Keine Beschreibung vorhanden.') + '</p>' +
            '</div>' +
            '<div>' +
                '<div class="produkt-preis">' + preisHtml + '</div>' +
                '<button class="btn-primary btn-full" ' + (ausverkauft ? 'disabled' : '') +
                        ' onclick="inDenWarenkorb(' + Number(p.id) + ')">' +
                    (ausverkauft ? 'Nicht verfügbar' : '+ In den Warenkorb') +
                '</button>' +
                adminButtons +
            '</div>';

        grid.appendChild(card);
    });
}

async function inDenWarenkorb(produktId) {
    if (!getToken()) {
        zeigeToast('Bitte melde dich zuerst an, um einzukaufen!', true);
        return;
    }
    const res = await fetch('/api/warenkorb/items', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ produktId: produktId, menge: 1 })
    });
    if (res.ok) {
        zeigeToast('Produkt in den Warenkorb gelegt!');
        ladeWarenkorb();
    } else {
        const err = await res.json();
        zeigeToast(err.fehler || 'Konnte nicht hinzugefügt werden', true);
    }
}


async function ladeWarenkorb() {
    const res = await fetch('/api/warenkorb', { headers: authHeaders() });
    if (!res.ok) return;
    const wk = await res.json();

    const gesamtArtikel = wk.items.reduce((summe, item) => summe + item.menge, 0);
    document.getElementById('warenkorbCount').textContent = gesamtArtikel;

    const container = document.getElementById('warenkorbItems');
    container.innerHTML = wk.items.length === 0 ? '<p style="color:#64748b;">Dein Warenkorb ist noch leer.</p>' : '';

    wk.items.forEach(item => {
        const div = document.createElement('div');
        div.className = 'warenkorb-item';
        div.innerHTML =
            '<div>' +
                '<strong>' + escapeHtml(item.produktName) + '</strong><br>' +
                '<small>' + item.menge + ' × ' + Number(item.einzelpreis).toFixed(2) + ' € = ' + Number(item.zwischensumme).toFixed(2) + ' €</small>' +
            '</div>' +
            '<button class="btn-danger" onclick="ausWarenkorbEntfernen(' + Number(item.produktId) + ')">×</button>';
        container.appendChild(div);
    });

    const basisSumme = Number(wk.gesamtpreis);
    const endSumme = aktiverRabattProzent > 0
        ? basisSumme * (1 - aktiverRabattProzent / 100)
        : basisSumme;

    document.getElementById('warenkorbGesamt').textContent = endSumme.toFixed(2) + ' €';
}

async function checkoutAusfuehren() {
    const query = aktiverGutscheinCode ? '?gutschein=' + encodeURIComponent(aktiverGutscheinCode) : '';
    const res = await fetch('/api/bestellungen/checkout' + query, {
        method: 'POST',
        headers: authHeaders()
    });
    const daten = await res.json();
    if (res.ok) {
        zeigeToast('Bestellung #' + daten.id + ' erfolgreich aufgegeben!');
        gutscheinEntfernen(true);
        ladeWarenkorb();
        ladeBestellungen();
        if (getRolle() === 'ADMIN') {
            ladeAlleBestellungen();
        }
        ladeProdukte();
    } else {
        zeigeToast(daten.fehler || 'Checkout fehlgeschlagen', true);
    }
}

async function ladeBestellungen() {
    const res = await fetch('/api/bestellungen/meine', { headers: authHeaders() });
    if (!res.ok) return;
    const liste = await res.json();

    const container = document.getElementById('bestellungenListe');
    container.innerHTML = liste.length === 0 ? '<p style="color:#64748b;">Noch keine Bestellungen aufgegeben.</p>' : '';

    liste.forEach(b => {
        const div = document.createElement('div');
        div.className = 'bestellung-card';
        const artikelText = b.positionen.map(p => p.menge + '× ' + escapeHtml(p.produktName)).join(', ');
        div.innerHTML =
            '<div class="bestellung-header">' +
                '<strong>Bestellung #' + Number(b.id) + '</strong>' +
                '<span class="badge-status">' + escapeHtml(b.status) + '</span>' +
            '</div>' +
            '<div class="bestellung-artikel">' + artikelText + '</div>' +
            '<div class="bestellung-summe">Gesamt: ' + Number(b.gesamtpreis).toFixed(2) + ' €</div>';
        container.appendChild(div);
    });
}


ansichtAktualisieren();