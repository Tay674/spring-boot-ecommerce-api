/**
 * Modul für die Ansicht "Admin-Dashboard" (#view-admin).
 * Verwendet sicheres DOM-Scripting ohne HTML-String-Konkatenation.
 */
(function () {
    'use strict';

    const STORAGE_KEY_BUNDLES = 'nrtb_showcase_bundles';
    const STORAGE_KEY_ORDER_NOTES = 'nrtb_admin_order_notes';
    const KATEGORIE_LABELS = {
        EINGABEGERAETE: 'Eingabegeräte',
        ZUBEHOER: 'Zubehör',
        AUDIO: 'Audio',
        MONITORE: 'Monitore',
        SONSTIGES: 'Sonstiges'
    };

    const DEFAULT_BUNDLES = [
        {
            id: 1,
            titel: 'Home-Office Starter-Paket',
            untertitel: 'Mechanische Tastatur + Ergonomische Maus',
            bildUrl: '/images/keyboard.png',
            vorteil: 'Sofort einsatzbereit für deinen Arbeitsplatz',
            gutscheinTipp: 'Mit Code SAVE10 zusätzlich 10 % sparen'
        },
        {
            id: 2,
            titel: 'Mobile Connectivity Bundle',
            untertitel: 'USB-C Hub + Magic Maus',
            bildUrl: '/images/UsbHub.png',
            vorteil: 'Maximale Anschlussvielfalt für Laptop & Tablet',
            gutscheinTipp: 'Für Studierende 20 % Rabatt mit STUDENT20'
        }
    ];

    const adminState = {
        produkte: [],
        bestellungen: [],
        inhalte: []
    };

    function formatEuro(wert) {
        const zahl = Number(wert) || 0;
        return zahl.toLocaleString('de-DE', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        }) + ' €';
    }

    function createEl(tag, className, text) {
        const el = document.createElement(tag);
        if (className) el.className = className;
        if (text !== undefined && text !== null) el.textContent = String(text);
        return el;
    }

    function getAuthHeaders() {
        const token = localStorage.getItem('jwt_token');
        const headers = { 'Content-Type': 'application/json' };
        if (token) {
            headers['Authorization'] = 'Bearer ' + token;
        }
        return headers;
    }

    function zeigeMeldung(text, typ) {
        if (typeof window.showGlobalAlert === 'function') {
            window.showGlobalAlert(text, typ);
        } else {
            alert(text);
        }
    }

    function init() {
        const prodForm = document.getElementById('admin-product-form');
        const cancelBtn = document.getElementById('admin-prod-cancel');
        const endSaleBtn = document.getElementById('admin-prod-end-sale');
        const refreshOrdersBtn = document.getElementById('btn-refresh-admin-orders');
        const simulateOrderBtn = document.getElementById('btn-simulate-order');

        const contentForm = document.getElementById('admin-content-form');
        const contentCancelBtn = document.getElementById('admin-content-cancel');
        const resetContentBtn = document.getElementById('btn-reset-default-content');

        if (prodForm) prodForm.addEventListener('submit', handleProductSubmit);
        if (cancelBtn) cancelBtn.addEventListener('click', resetProductForm);
        if (endSaleBtn) endSaleBtn.addEventListener('click', beendeSale);
        if (refreshOrdersBtn) refreshOrdersBtn.addEventListener('click', ladeAlleBestellungen);
        if (simulateOrderBtn) simulateOrderBtn.addEventListener('click', simuliereFakeBestellung);

        if (contentForm) contentForm.addEventListener('submit', handleContentSubmit);
        if (contentCancelBtn) contentCancelBtn.addEventListener('click', resetContentForm);
        if (resetContentBtn) resetContentBtn.addEventListener('click', resetDefaultContents);
    }

    async function render() {
        ladeSeitenInhalte();
        await Promise.all([
            ladeAdminProdukte(),
            ladeAlleBestellungen()
        ]);
    }

    // =========================================================
    // BEREICH A: PRODUKT-CRUD (ANLEGEN, BEARBEITEN, LÖSCHEN)
    // =========================================================

    async function ladeAdminProdukte() {
        const container = document.getElementById('admin-products-list');
        if (!container) return;

        try {
            const response = await fetch('/api/produkte?page=0&size=100', {
                headers: getAuthHeaders()
            });
            if (!response.ok) {
                throw new Error('Produkte konnten nicht geladen werden.');
            }

            const data = await response.json();
            adminState.produkte = Array.isArray(data) ? data : (data.content || []);
            renderAdminProdukte();
        } catch (err) {
            container.innerHTML = '';
            container.appendChild(createEl('div', 'alert alert-error', err.message));
        }
    }

    function renderAdminProdukte() {
        const container = document.getElementById('admin-products-list');
        if (!container) return;
        container.innerHTML = '';

        if (adminState.produkte.length === 0) {
            container.appendChild(createEl('p', 'muted', 'Keine Produkte vorhanden.'));
            return;
        }

        adminState.produkte.forEach(function (p) {
            const row = createEl('div', 'admin-list-item');

            const infoBox = createEl('div');
            const title = createEl('strong', '', '#' + p.id + ' ' + p.name);
            const metaWrap = createEl('div', 'muted');
            const preisText = (p.alterPreis && Number(p.alterPreis) > Number(p.preis))
                ? formatEuro(p.preis) + ' (statt ' + formatEuro(p.alterPreis) + ')'
                : formatEuro(p.preis);
            const saleBisText = p.saleBis
                ? ' | SALE bis: ' + new Date(p.saleBis).toLocaleString('de-DE')
                : '';
            const meta = createEl('small', '', 'Preis: ' + preisText + ' | Bestand: ' + p.lagerbestand + ' Stk.' + saleBisText);

            metaWrap.appendChild(meta);
            infoBox.appendChild(title);
            infoBox.appendChild(createEl('span', 'badge-category',
                KATEGORIE_LABELS[p.kategorie] || p.kategorie || 'Sonstiges'));
            infoBox.appendChild(metaWrap);

            const btnRow = createEl('div', 'btn-row');
            const editBtn = createEl('button', 'btn btn-outline btn-xs', 'Bearbeiten');
            editBtn.type = 'button';
            editBtn.addEventListener('click', function () {
                fuelleProductForm(p);
            });

            const delBtn = createEl('button', 'btn btn-danger btn-xs', 'Löschen');
            delBtn.type = 'button';
            delBtn.addEventListener('click', function () {
                loescheProdukt(p.id);
            });

            btnRow.appendChild(editBtn);
            btnRow.appendChild(delBtn);

            row.appendChild(infoBox);
            row.appendChild(btnRow);
            container.appendChild(row);
        });
    }

    function fuelleProductForm(produkt) {
        document.getElementById('admin-prod-id').value = produkt.id;
        document.getElementById('admin-prod-name').value = produkt.name || '';
        document.getElementById('admin-prod-beschreibung').value = produkt.beschreibung || '';
        document.getElementById('admin-prod-kategorie').value = produkt.kategorie || 'SONSTIGES';
        document.getElementById('admin-prod-preis').value = produkt.preis ?? '';
        document.getElementById('admin-prod-alter-preis').value = produkt.alterPreis ?? '';
        document.getElementById('admin-prod-bestand').value = produkt.lagerbestand ?? 0;
        document.getElementById('admin-prod-bild').value = produkt.bildUrl || '';
        document.getElementById('admin-prod-sale-bis').value = produkt.saleBis ? produkt.saleBis.slice(0, 16) : '';

        const titleEl = document.getElementById('admin-form-title');
        const submitBtn = document.getElementById('admin-prod-submit');
        const cancelBtn = document.getElementById('admin-prod-cancel');
        const endSaleBtn = document.getElementById('admin-prod-end-sale');

        if (titleEl) titleEl.textContent = 'Produkt #' + produkt.id + ' bearbeiten';
        if (submitBtn) submitBtn.textContent = 'Änderungen speichern';
        if (cancelBtn) cancelBtn.hidden = false;
        if (endSaleBtn) {
            endSaleBtn.hidden = !produkt.alterPreis || Number(produkt.alterPreis) <= Number(produkt.preis);
        }

        document.getElementById('admin-product-form').scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    function resetProductForm() {
        const form = document.getElementById('admin-product-form');
        if (form) form.reset();
        const idInput = document.getElementById('admin-prod-id');
        if (idInput) idInput.value = '';

        const titleEl = document.getElementById('admin-form-title');
        const submitBtn = document.getElementById('admin-prod-submit');
        const cancelBtn = document.getElementById('admin-prod-cancel');
        const endSaleBtn = document.getElementById('admin-prod-end-sale');

        if (titleEl) titleEl.textContent = 'Neues Produkt anlegen';
        if (submitBtn) submitBtn.textContent = 'Speichern';
        if (cancelBtn) cancelBtn.hidden = true;
        if (endSaleBtn) endSaleBtn.hidden = true;
    }

    function beendeSale() {
        const preisInput = document.getElementById('admin-prod-preis');
        const alterPreisInput = document.getElementById('admin-prod-alter-preis');
        const saleBisInput = document.getElementById('admin-prod-sale-bis');
        const form = document.getElementById('admin-product-form');

        if (!preisInput || !alterPreisInput || !saleBisInput || !alterPreisInput.value || !form) return;

        preisInput.value = alterPreisInput.value;
        alterPreisInput.value = '';
        saleBisInput.value = '';
        form.requestSubmit();
    }

    async function handleProductSubmit(event) {
        event.preventDefault();

        const idVal = document.getElementById('admin-prod-id').value.trim();
        const alterPreisVal = document.getElementById('admin-prod-alter-preis').value.trim();

        const payload = {
            name: document.getElementById('admin-prod-name').value.trim(),
            beschreibung: document.getElementById('admin-prod-beschreibung').value.trim(),
            kategorie: document.getElementById('admin-prod-kategorie').value,
            preis: parseFloat(document.getElementById('admin-prod-preis').value),
            alterPreis: alterPreisVal ? parseFloat(alterPreisVal) : null,
            lagerbestand: parseInt(document.getElementById('admin-prod-bestand').value, 10),
            bildUrl: document.getElementById('admin-prod-bild').value.trim() || '/images/keyboard.png',
            saleBis: document.getElementById('admin-prod-sale-bis').value || null
        };

        const isEdit = Boolean(idVal);
        const url = isEdit ? '/api/produkte/' + idVal : '/api/produkte';
        const method = isEdit ? 'PUT' : 'POST';

        try {
            const response = await fetch(url, {
                method: method,
                headers: getAuthHeaders(),
                body: JSON.stringify(payload)
            });

            if (!response.ok) {
                const err = await response.json().catch(function () { return {}; });
                throw new Error(err.message || 'Produkt konnte nicht gespeichert werden.');
            }

            resetProductForm();
            await ladeAdminProdukte();
            zeigeMeldung(isEdit ? 'Produkt aktualisiert.' : 'Neues Produkt angelegt.', 'success');
        } catch (err) {
            zeigeMeldung(err.message, 'error');
        }
    }

    async function loescheProdukt(id) {
        if (!confirm('Produkt #' + id + ' wirklich löschen?')) return;

        try {
            const response = await fetch('/api/produkte/' + id, {
                method: 'DELETE',
                headers: getAuthHeaders()
            });

            if (!response.ok) {
                const err = await response.json().catch(function () { return {}; });
                throw new Error(err.message || 'Produkt konnte nicht gelöscht werden.');
            }
            await ladeAdminProdukte();
            zeigeMeldung('Produkt #' + id + ' gelöscht.', 'info');
        } catch (err) {
            zeigeMeldung(err.message, 'error');
        }
    }

    // =========================================================
    // BEREICH B: SEITENINHALTE & SHOWCASE-PAKETE VERWALTEN
    // =========================================================

    function ladeSeitenInhalte() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY_BUNDLES);
            adminState.inhalte = raw ? JSON.parse(raw) : DEFAULT_BUNDLES.slice();
        } catch (e) {
            adminState.inhalte = DEFAULT_BUNDLES.slice();
        }
        renderSeitenInhalte();
    }

    function speichereSeitenInhalte() {
        localStorage.setItem(STORAGE_KEY_BUNDLES, JSON.stringify(adminState.inhalte));
        renderSeitenInhalte();
        if (typeof window.renderShowcase === 'function') {
            window.renderShowcase();
        }
    }

    function renderSeitenInhalte() {
        const container = document.getElementById('admin-contents-list');
        if (!container) return;
        container.innerHTML = '';

        if (adminState.inhalte.length === 0) {
            container.appendChild(createEl('p', 'muted', 'Keine Seiteninhalte konfiguriert.'));
            return;
        }

        adminState.inhalte.forEach(function (item) {
            const row = createEl('div', 'admin-list-item');

            const infoBox = createEl('div');
            const title = createEl('strong', '', item.titel);
            const subWrap = createEl('div', 'muted');
            const sub = createEl('small', '', item.untertitel);

            subWrap.appendChild(sub);
            infoBox.appendChild(title);
            infoBox.appendChild(subWrap);

            const btnRow = createEl('div', 'btn-row');

            const editBtn = createEl('button', 'btn btn-outline btn-xs', 'Ändern');
            editBtn.type = 'button';
            editBtn.addEventListener('click', function () {
                fuelleContentForm(item);
            });

            const delBtn = createEl('button', 'btn btn-danger btn-xs', 'Löschen');
            delBtn.type = 'button';
            delBtn.addEventListener('click', function () {
                adminState.inhalte = adminState.inhalte.filter(function (c) {
                    return Number(c.id) !== Number(item.id);
                });
                speichereSeitenInhalte();
                zeigeMeldung('Seiteninhalt entfernt.', 'info');
            });

            btnRow.appendChild(editBtn);
            btnRow.appendChild(delBtn);

            row.appendChild(infoBox);
            row.appendChild(btnRow);
            container.appendChild(row);
        });
    }

    function fuelleContentForm(eintrag) {
        document.getElementById('admin-content-id').value = eintrag.id;
        document.getElementById('admin-content-titel').value = eintrag.titel || '';
        document.getElementById('admin-content-untertitel').value = eintrag.untertitel || '';
        document.getElementById('admin-content-vorteil').value = eintrag.vorteil || '';
        document.getElementById('admin-content-badge').value = eintrag.gutscheinTipp || '';
        document.getElementById('admin-content-bild').value = eintrag.bildUrl || '/images/keyboard.png';

        document.getElementById('admin-content-form-title').textContent = 'Seiteninhalt bearbeiten';
        document.getElementById('admin-content-submit').textContent = 'Änderungen übernehmen';
        document.getElementById('admin-content-cancel').hidden = false;

        document.getElementById('admin-content-form').scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    function resetContentForm() {
        const form = document.getElementById('admin-content-form');
        if (form) form.reset();
        document.getElementById('admin-content-id').value = '';
        document.getElementById('admin-content-form-title').textContent = 'Seiteninhalt / Showcase-Paket hinzufügen';
        document.getElementById('admin-content-submit').textContent = 'Inhalt speichern';
        document.getElementById('admin-content-cancel').hidden = true;
    }

    function handleContentSubmit(event) {
        event.preventDefault();

        const idVal = document.getElementById('admin-content-id').value.trim();
        const datensatz = {
            id: idVal ? Number(idVal) : Date.now(),
            titel: document.getElementById('admin-content-titel').value.trim(),
            untertitel: document.getElementById('admin-content-untertitel').value.trim(),
            vorteil: document.getElementById('admin-content-vorteil').value.trim(),
            gutscheinTipp: document.getElementById('admin-content-badge').value.trim() || 'Portfolio-Highlight',
            bildUrl: document.getElementById('admin-content-bild').value
        };

        if (idVal) {
            adminState.inhalte = adminState.inhalte.map(function (c) {
                return Number(c.id) === Number(idVal) ? datensatz : c;
            });
            zeigeMeldung('Seiteninhalt aktualisiert.', 'success');
        } else {
            adminState.inhalte.push(datensatz);
            zeigeMeldung('Neuer Seiteninhalt hinzugefügt.', 'success');
        }

        resetContentForm();
        speichereSeitenInhalte();
    }

    function resetDefaultContents() {
        adminState.inhalte = DEFAULT_BUNDLES.slice();
        resetContentForm();
        speichereSeitenInhalte();
        zeigeMeldung('Standard-Inhalte wiederhergestellt.', 'info');
    }
      // =========================================================
    // BEREICH C: MANUELLE BESTELLBEARBEITUNG & FAKE-SZENARIO
    // =========================================================

    function getAdminNotizen() {
        try {
            return JSON.parse(localStorage.getItem(STORAGE_KEY_ORDER_NOTES) || '{}');
        } catch (e) {
            return {};
        }
    }

    function speichereAdminNotiz(bestellungId, notizText) {
        const notizen = getAdminNotizen();
        if (notizText.trim()) {
            notizen[bestellungId] = notizText.trim();
        } else {
            delete notizen[bestellungId];
        }
        localStorage.setItem(STORAGE_KEY_ORDER_NOTES, JSON.stringify(notizen));
        zeigeMeldung('Interne Notiz für Bestellung #' + bestellungId + ' gespeichert.', 'success');
    }

    async function ladeAlleBestellungen() {
        const container = document.getElementById('admin-orders-list');
        if (!container) return;

        try {
            const response = await fetch('/api/bestellungen/alle', {
                headers: getAuthHeaders()
            });

            if (!response.ok) {
                throw new Error('Kundenbestellungen konnten nicht geladen werden.');
            }

            const data = await response.json();
            adminState.bestellungen = Array.isArray(data) ? data : [];
            renderAdminBestellungen();
        } catch (err) {
            container.innerHTML = '';
            container.appendChild(createEl('div', 'alert alert-error', err.message));
        }
    }

    function renderAdminBestellungen() {
        const container = document.getElementById('admin-orders-list');
        if (!container) return;
        container.innerHTML = '';

        if (adminState.bestellungen.length === 0) {
            container.appendChild(createEl('p', 'muted', 'Keine Kundenbestellungen vorhanden. Nutze oben „+ Fake-Bestellung simulieren“ für ein Demo-Szenario.'));
            return;
        }

        const statusOptionen = ['NEU', 'BEZAHLT', 'VERSENDET', 'STORNIERT'];
        const notizen = getAdminNotizen();

        adminState.bestellungen.forEach(function (b) {
            const aktuellerStatus = String(b.status || 'NEU').toUpperCase();
            const datum = b.bestelltAm ? new Date(b.bestelltAm).toLocaleString('de-DE') : '-';

            const card = createEl('article', 'admin-order-item');
            const topRow = createEl('div', 'admin-order-top');

            const leftInfo = createEl('div');
            leftInfo.appendChild(createEl('strong', '', 'Bestellung #' + b.id));
            leftInfo.appendChild(createEl('span', 'badge-kunde', 'Kunde-ID: ' + (b.kundeId ?? '-')));
            const subLine = createEl('div', 'muted');
            subLine.appendChild(createEl('small', '', datum + ' | Zahlung: ' + (b.zahlungsart || '-')));
            leftInfo.appendChild(subLine);
            if (b.gutschein) {
                leftInfo.appendChild(createEl('span', 'badge-coupon', 'Gutschein: ' + b.gutschein));
            }

            const actionsBox = createEl('div', 'admin-order-actions');
            actionsBox.appendChild(createEl('strong', 'order-total', formatEuro(b.gesamtpreis)));

            const select = createEl('select', 'input-select');
            select.setAttribute('aria-label', 'Bestellstatus ändern');
            statusOptionen.forEach(function (st) {
                const opt = createEl('option', '', st);
                opt.value = st;
                if (st === aktuellerStatus) opt.selected = true;
                select.appendChild(opt);
            });
            select.addEventListener('change', function () {
                aendereBestellStatus(b.id, select.value);
            });
            actionsBox.appendChild(select);

            topRow.appendChild(leftInfo);
            topRow.appendChild(actionsBox);
            card.appendChild(topRow);

            const posList = createEl('ul', 'admin-order-positions');
            (b.positionen || b.items || []).forEach(function (pos) {
                const name = pos.produktName || pos.name || 'Artikel';
                const menge = Number(pos.menge) || 1;
                posList.appendChild(createEl('li', '', menge + 'x ' + name));
            });
            card.appendChild(posList);

            const noteRow = createEl('div', 'coupon-input-group');
            noteRow.style.marginTop = '0.65rem';
            const noteInput = createEl('input');
            noteInput.type = 'text';
            noteInput.value = notizen[b.id] || '';
            noteInput.placeholder = 'Manuelle Admin-Notiz / DHL-Tracking / Rückfrage...';

            const saveNoteBtn = createEl('button', 'btn btn-outline btn-xs', 'Notiz speichern');
            saveNoteBtn.type = 'button';
            saveNoteBtn.addEventListener('click', function () {
                speichereAdminNotiz(b.id, noteInput.value);
            });

            noteRow.appendChild(noteInput);
            noteRow.appendChild(saveNoteBtn);
            card.appendChild(noteRow);

            container.appendChild(card);
        });
    }

    async function aendereBestellStatus(bestellungId, neuerStatus) {
        try {
            const url = '/api/bestellungen/' + bestellungId + '/status?status=' + encodeURIComponent(neuerStatus);
            const response = await fetch(url, {
                method: 'PATCH',
                headers: getAuthHeaders()
            });

            if (!response.ok) {
                const err = await response.json().catch(function () { return {}; });
                throw new Error(err.message || 'Status konnte nicht aktualisiert werden.');
            }

            zeigeMeldung('Bestellung #' + bestellungId + ' auf "' + neuerStatus + '" gesetzt.', 'success');
            await ladeAlleBestellungen();
            if (neuerStatus === 'STORNIERT') {
                await ladeAdminProdukte();
            }
        } catch (err) {
            zeigeMeldung(err.message, 'error');
            await ladeAlleBestellungen();
        }
    }

    async function simuliereFakeBestellung() {
        const verfuegbare = adminState.produkte.filter(function (p) { return Number(p.lagerbestand) > 0; });
        if (verfuegbare.length === 0) {
            zeigeMeldung('Keine verfügbaren Produkte mit Lagerbestand > 0 vorhanden.', 'warning');
            return;
        }

        const zufallsProdukt = verfuegbare[Math.floor(Math.random() * verfuegbare.length)];
        const szenarien = [
            { empfaengerName: 'Lena Weber', strasse: 'Bahnhofstraße 14', plz: '45657', ort: 'Recklinghausen', zahlungsart: 'PAYPAL', gutschein: 'SAVE10' },
            { empfaengerName: 'Jonas Becker', strasse: 'Lindenallee 8', plz: '44137', ort: 'Dortmund', zahlungsart: 'RECHNUNG', gutschein: null },
            { empfaengerName: 'Mia Hoffmann', strasse: 'Universitätsstraße 102', plz: '44789', ort: 'Bochum', zahlungsart: 'KREDITKARTE', gutschein: 'STUDENT20' }
        ];
        const szenario = szenarien[Math.floor(Math.random() * szenarien.length)];
        const istSaleArtikel = zufallsProdukt.alterPreis != null
            && Number(zufallsProdukt.alterPreis) > Number(zufallsProdukt.preis);
        if (istSaleArtikel) {
            delete szenario.gutschein;
        }

        try {
            let simulierterToken = localStorage.getItem('jwt_token');
            let fallbackAufAktuellesKonto = false;
            const loginRes = await fetch('/api/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username: 'kunde', password: 'kunde123' })
            });

            if (loginRes.ok) {
                const loginData = await loginRes.json();
                if (typeof loginData.token === 'string' && loginData.token) {
                    simulierterToken = loginData.token;
                } else {
                    fallbackAufAktuellesKonto = true;
                }
            } else {
                fallbackAufAktuellesKonto = true;
                console.warn('Demo-Kunde konnte nicht angemeldet werden. HTTP-Status:', loginRes.status);
            }

            if (fallbackAufAktuellesKonto) {
                console.warn('Die Testbestellung wird mit dem aktuell angemeldeten Konto simuliert.');
            }
            if (!simulierterToken) {
                throw new Error('Kein Token für die Testbestellung verfügbar.');
            }

            const simulierungsHeader = {
                'Content-Type': 'application/json',
                'Authorization': 'Bearer ' + simulierterToken
            };
            const cartRes = await fetch('/api/warenkorb/items', {
                method: 'POST',
                headers: simulierungsHeader,
                body: JSON.stringify({ produktId: zufallsProdukt.id, menge: 1 })
            });
            if (!cartRes.ok) {
                throw new Error('Warenkorb für Simulation konnte nicht befüllt werden.');
            }

            const checkoutRes = await fetch('/api/bestellungen/checkout', {
                method: 'POST',
                headers: simulierungsHeader,
                body: JSON.stringify(szenario)
            });
            if (!checkoutRes.ok) {
                const err = await checkoutRes.json().catch(function () { return {}; });
                throw new Error(err.message || 'Simulated Checkout fehlgeschlagen.');
            }

            const neueBestellung = await checkoutRes.json();
            speichereAdminNotiz(neueBestellung.id, 'Demo-Szenario (automatisch erzeugt – bereit zur manuellen Prüfung)');

            await Promise.all([ladeAlleBestellungen(), ladeAdminProdukte()]);
            const kontoHinweis = fallbackAufAktuellesKonto ? ' (mit aktuellem Konto als Fallback)' : '';
            zeigeMeldung('Fake-Bestellung #' + neueBestellung.id + ' (' + szenario.empfaengerName + ') erstellt!' + kontoHinweis, 'success');
        } catch (err) {
            zeigeMeldung(err.message, 'error');
        }
    }

    window.AdminModule = {
        init: init,
        render: render
    };
})();