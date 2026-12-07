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
