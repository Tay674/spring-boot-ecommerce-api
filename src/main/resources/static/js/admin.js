let geladeneProdukte = [];

function produktBearbeitenStarten(id) {
    const p = geladeneProdukte.find(item => item.id === id);
    if (!p) return;

    document.getElementById('editProdId').value = p.id;
    document.getElementById('prodName').value = p.name;
    document.getElementById('prodBeschreibung').value = p.beschreibung || '';
    document.getElementById('prodBild').value = p.bildUrl || '';
    document.getElementById('prodPreis').value = p.preis;
    document.getElementById('prodAlterPreis').value = p.alterPreis || '';
    document.getElementById('prodBestand').value = p.lagerbestand;

    document.getElementById('adminFormTitel').textContent = 'Produkt bearbeiten: ' + p.name;
    document.getElementById('adminSaveBtn').textContent = 'Änderungen speichern';
    document.getElementById('adminCancelBtn').classList.remove('hidden');
    document.getElementById('adminPanel').scrollIntoView({ behavior: 'smooth' });
}

function bearbeitungAbbrechen() {
    document.getElementById('editProdId').value = '';
    document.getElementById('prodName').value = '';
    document.getElementById('prodBeschreibung').value = '';
    document.getElementById('prodBild').value = '';
    document.getElementById('prodPreis').value = '';
    document.getElementById('prodAlterPreis').value = '';
    document.getElementById('prodBestand').value = '';

    document.getElementById('adminFormTitel').textContent = 'Admin-Bereich: Neues Produkt einstellen';
    document.getElementById('adminSaveBtn').textContent = 'Produkt veröffentlichen';
    document.getElementById('adminCancelBtn').classList.add('hidden');
}

async function produktSpeichern() {
    const editId = document.getElementById('editProdId').value;
    const alterPreisVal = document.getElementById('prodAlterPreis').value;
    const bestandVal = parseInt(document.getElementById('prodBestand').value);

    if (isNaN(bestandVal) || bestandVal < 0) {
        zeigeToast('Lagerbestand darf nicht negativ sein!', true);
        return;
    }

    const body = {
        name: document.getElementById('prodName').value,
        beschreibung: document.getElementById('prodBeschreibung').value,
        bildUrl: document.getElementById('prodBild').value.trim(),
        preis: parseFloat(document.getElementById('prodPreis').value),
        alterPreis: alterPreisVal ? parseFloat(alterPreisVal) : null,
        lagerbestand: bestandVal
    };

    const url = editId ? '/api/produkte/' + editId : '/api/produkte';
    const method = editId ? 'PUT' : 'POST';

    const res = await fetch(url, {
        method: method,
        headers: authHeaders(),
        body: JSON.stringify(body)
    });

    const daten = await res.json();
    if (res.ok) {
        zeigeToast(editId ? 'Produkt "' + daten.name + '" aktualisiert!' : 'Produkt "' + daten.name + '" angelegt!');
        bearbeitungAbbrechen();
        ladeProdukte();
    } else {
        zeigeToast(daten.fehler || daten.name || daten.preis || daten.alterPreis || 'Fehler beim Speichern', true);
    }
}

async function produktLoeschen(id, name) {
    if (!confirm('Soll "' + name + '" wirklich gelöscht werden?')) return;

    const res = await fetch('/api/produkte/' + id, {
        method: 'DELETE',
        headers: authHeaders()
    });

    if (res.ok) {
        zeigeToast('Produkt gelöscht.');
        ladeProdukte();
    } else {
        zeigeToast('Produkt konnte nicht gelöscht werden (evtl. schon bestellt).', true);
    }
}


async function ladeAlleBestellungen() {
    const res = await fetch('/api/bestellungen/alle', { headers: authHeaders() });
    if (!res.ok) return;
    const liste = await res.json();

    const container = document.getElementById('adminBestellungenListe');
    container.innerHTML = liste.length === 0 ? '<p style="color:#64748b;">Noch keine Kundenbestellungen vorhanden.</p>' : '';

    const statusOptionen = ['NEU', 'BEZAHLT', 'VERSENDET', 'STORNIERT'];

    liste.forEach(b => {
        const div = document.createElement('div');
        div.className = 'bestellung-card';
        const artikelText = b.positionen.map(p => p.menge + '× ' + escapeHtml(p.produktName)).join(', ');

        const optionsHtml = statusOptionen.map(st =>
            '<option value="' + st + '"' + (b.status === st ? ' selected' : '') + '>' + st + '</option>'
        ).join('');

        div.innerHTML =
            '<div class="bestellung-header">' +
                '<div>' +
                    '<strong>Bestellung #' + Number(b.id) + '</strong> ' +
                    '<span style="font-size:12px; color:#64748b;">(Kunden-ID: #' + Number(b.kundeId) + ')</span>' +
                '</div>' +
                '<select class="status-select" onchange="bestellStatusAendern(' + Number(b.id) + ', this.value)">' +
                    optionsHtml +
                '</select>' +
            '</div>' +
            '<div class="bestellung-artikel">' + artikelText + '</div>' +
            '<div class="bestellung-summe">Gesamt: ' + Number(b.gesamtpreis).toFixed(2) + ' €</div>';

        container.appendChild(div);
    });
}

async function bestellStatusAendern(id, neuerStatus) {
    const res = await fetch('/api/bestellungen/' + id + '/status?status=' + encodeURIComponent(neuerStatus), {
        method: 'PATCH',
        headers: authHeaders()
    });

    if (res.ok) {
        zeigeToast('Status von Bestellung #' + id + ' auf ' + neuerStatus + ' gesetzt!');
        ladeAlleBestellungen();
        ladeBestellungen();
        ladeProdukte(); // Aktualisiert Lagerbestand automatisch (wichtig bei STORNIERT!)
    } else {
        const err = await res.json();
        zeigeToast(err.fehler || 'Status konnte nicht geändert werden', true);
    }
}
