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
    const PRODUKT_PRESETS = {
        '4001001001001': {
            name: 'Mechanische Gaming-Tastatur RGB',
            beschreibung: 'Mechanische Gaming-Tastatur mit anpassbarer RGB-Beleuchtung und präzisen Tasten.',
            kategorie: 'EINGABEGERAETE',
            preis: '79.99',
            lagerbestand: '12',
            bildUrl: '/images/keyboard.png'
        },
        '4001001001002': {
            name: 'Ergonomische Wireless Maus',
            beschreibung: 'Kabellose, ergonomisch geformte Maus für komfortables Arbeiten.',
            kategorie: 'EINGABEGERAETE',
            preis: '39.99',
            lagerbestand: '20',
            bildUrl: '/images/maus.png'
        },
        '4001001001003': {
            name: '7-in-1 USB-C Hub',
            beschreibung: 'Kompakter USB-C Hub mit sieben Anschlüssen für Laptop und Arbeitsplatz.',
            kategorie: 'ZUBEHOER',
            preis: '49.99',
            lagerbestand: '15',
            bildUrl: '/images/UsbHub.png'
        },
        '4001001001004': {
            name: 'Studio USB-Kondensatormikrofon',
            beschreibung: 'USB-Kondensatormikrofon für Sprachaufnahmen, Streaming und Videokonferenzen.',
            kategorie: 'AUDIO',
            preis: '89.99',
            lagerbestand: '8',
            bildUrl: '/images/microphone.svg'
        },
        '4001001001005': {
            name: '27" IPS QHD Monitor',
            beschreibung: '27-Zoll-Monitor mit IPS-Panel und QHD-Auflösung für Arbeit und Multimedia.',
            kategorie: 'MONITORE',
            preis: '249.99',
            lagerbestand: '6',
            bildUrl: '/images/monitor.svg'
        }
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
        inhalte: [],
        bestellSuche: '',
        bestellStatus: 'ALLE',
        bestellSeite: 0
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
        const scannerInput = document.getElementById('admin-scanner-input');
        const scannerFetchBtn = document.getElementById('admin-scanner-fetch');
        const scannerPreset = document.getElementById('admin-scanner-preset-select');
        const imageFileInput = document.getElementById('admin-prod-bild-datei');
        const imagePathInput = document.getElementById('admin-prod-bild');
        const orderSearchInput = document.getElementById('admin-orders-search');
        const orderStatusFilter = document.getElementById('admin-orders-status-filter');
        const orderPrevBtn = document.getElementById('admin-orders-prev');
        const orderNextBtn = document.getElementById('admin-orders-next');

        const contentForm = document.getElementById('admin-content-form');
        const contentCancelBtn = document.getElementById('admin-content-cancel');
        const resetContentBtn = document.getElementById('btn-reset-default-content');

        if (prodForm) prodForm.addEventListener('submit', handleProductSubmit);
        if (cancelBtn) cancelBtn.addEventListener('click', resetProductForm);
        if (endSaleBtn) endSaleBtn.addEventListener('click', beendeSale);
        if (refreshOrdersBtn) refreshOrdersBtn.addEventListener('click', ladeAlleBestellungen);
        if (simulateOrderBtn) simulateOrderBtn.addEventListener('click', simuliereFakeBestellung);
        if (scannerFetchBtn) scannerFetchBtn.addEventListener('click', function () {
            fuelleScannerTreffer(scannerInput ? scannerInput.value : '');
        });
        if (scannerInput) scannerInput.addEventListener('keydown', function (event) {
            if (event.key === 'Enter') {
                event.preventDefault();
                fuelleScannerTreffer(scannerInput.value);
            }
        });
        if (scannerPreset) scannerPreset.addEventListener('change', function () {
            if (scannerPreset.value) fuelleScannerTreffer(scannerPreset.value);
        });
        if (imageFileInput) imageFileInput.addEventListener('change', ladeProduktbildHoch);
        if (imagePathInput) imagePathInput.addEventListener('change', function () {
            setzeProduktbildVorschau(imagePathInput.value);
        });
        if (orderSearchInput) orderSearchInput.addEventListener('input', function () {
            adminState.bestellSuche = orderSearchInput.value.trim().toLocaleLowerCase('de-DE');
            adminState.bestellSeite = 0;
            renderAdminBestellungen();
        });
        if (orderStatusFilter) orderStatusFilter.addEventListener('change', function () {
            adminState.bestellStatus = orderStatusFilter.value;
            adminState.bestellSeite = 0;
            renderAdminBestellungen();
        });
        if (orderPrevBtn) orderPrevBtn.addEventListener('click', function () {
            if (adminState.bestellSeite > 0) {
                adminState.bestellSeite--;
                renderAdminBestellungen();
            }
        });
        if (orderNextBtn) orderNextBtn.addEventListener('click', function () {
            adminState.bestellSeite++;
            renderAdminBestellungen();
        });

        if (contentForm) contentForm.addEventListener('submit', handleContentSubmit);
        if (contentCancelBtn) contentCancelBtn.addEventListener('click', resetContentForm);
        if (resetContentBtn) resetContentBtn.addEventListener('click', resetDefaultContents);
        initAdminTabs();
    }

    function initAdminTabs() {
        const tabs = Array.from(document.querySelectorAll('.admin-tab'));
        tabs.forEach(function (tab, index) {
            tab.addEventListener('click', function () {
                aktiviereAdminTab(tab);
            });
            tab.addEventListener('keydown', function (event) {
                if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
                event.preventDefault();
                const richtung = event.key === 'ArrowRight' ? 1 : -1;
                const naechsterIndex = (index + richtung + tabs.length) % tabs.length;
                tabs[naechsterIndex].focus();
                aktiviereAdminTab(tabs[naechsterIndex]);
            });
        });
    }

    function aktiviereAdminTab(aktiverTab) {
        document.querySelectorAll('.admin-tab').forEach(function (tab) {
            const istAktiv = tab === aktiverTab;
            tab.classList.toggle('active', istAktiv);
            tab.setAttribute('aria-selected', String(istAktiv));
            tab.tabIndex = istAktiv ? 0 : -1;
            const panel = document.getElementById(tab.getAttribute('aria-controls'));
            if (panel) panel.hidden = !istAktiv;
        });
    }

    function zeigeScannerMeldung(text, typ) {
        const feedback = document.getElementById('admin-scanner-feedback');
        if (!feedback) return;
        feedback.textContent = text;
        feedback.className = 'admin-scanner-feedback ' + (typ || '');
    }

    function fuelleScannerTreffer(ean) {
        const code = String(ean || '').trim();
        const preset = PRODUKT_PRESETS[code];
        if (!preset) {
            zeigeScannerMeldung('Kein Produkt zu diesem Code gefunden. Prüfe den Code oder wähle ein Hardware-Preset.', 'error');
            return;
        }

        resetProductForm();
        document.getElementById('admin-prod-name').value = preset.name;
        document.getElementById('admin-prod-beschreibung').value = preset.beschreibung;
        document.getElementById('admin-prod-kategorie').value = preset.kategorie;
        document.getElementById('admin-prod-preis').value = preset.preis;
        document.getElementById('admin-prod-bestand').value = preset.lagerbestand;
        document.getElementById('admin-prod-bild').value = preset.bildUrl;
        setzeProduktbildVorschau(preset.bildUrl);

        const scannerInput = document.getElementById('admin-scanner-input');
        const scannerPreset = document.getElementById('admin-scanner-preset-select');
        if (scannerInput) scannerInput.value = code;
        if (scannerPreset) scannerPreset.value = code;
        zeigeScannerMeldung('Produktdaten für „' + preset.name + '“ wurden ins Formular übernommen.', 'success');
        document.getElementById('admin-prod-name').focus();
    }

    async function ladeProduktbildHoch(event) {
        const datei = event.target.files && event.target.files[0];
        if (!datei) return;
        const erlaubteTypen = ['image/png', 'image/jpeg', 'image/webp'];
        if (!erlaubteTypen.includes(datei.type) || datei.size > 5 * 1024 * 1024) {
            zeigeMeldung('Bitte eine PNG-, JPEG- oder WebP-Datei bis höchstens 5 MB auswählen.', 'error');
            event.target.value = '';
            return;
        }

        const daten = new FormData();
        daten.append('file', datei);
        const token = localStorage.getItem('jwt_token');
        const header = token ? { Authorization: 'Bearer ' + token } : {};
        event.target.disabled = true;
        try {
            const response = await fetch('/api/produkte/bild-upload', {
                method: 'POST',
                headers: header,
                body: daten
            });
            const ergebnis = await response.json().catch(function () { return {}; });
            if (!response.ok) {
                throw new Error(ergebnis.detail || ergebnis.message || 'Produktbild konnte nicht hochgeladen werden.');
            }
            if (typeof ergebnis.bildUrl !== 'string'
                    || !/^\/uploads\/images\/[0-9a-f-]+\.(png|jpg|webp)$/i.test(ergebnis.bildUrl)) {
                throw new Error('Der Server hat keine gültige Bildadresse zurückgegeben.');
            }
            document.getElementById('admin-prod-bild').value = ergebnis.bildUrl;
            setzeProduktbildVorschau(ergebnis.bildUrl);
            zeigeMeldung('Produktbild wurde sicher hochgeladen.', 'success');
        } catch (err) {
            zeigeMeldung(err.message, 'error');
        } finally {
            event.target.disabled = false;
        }
    }

    function setzeProduktbildVorschau(bildUrl) {
        const vorschau = document.getElementById('admin-prod-bild-preview');
        if (!vorschau) return;
        const sichereLokaleUrl = typeof bildUrl === 'string'
            && (/^\/images\/[a-z0-9_-][a-z0-9._-]*$/i.test(bildUrl)
                || /^\/uploads\/images\/[a-z0-9-]+\.(png|jpg|webp)$/i.test(bildUrl));
        if (!sichereLokaleUrl) {
            vorschau.removeAttribute('src');
            vorschau.hidden = true;
            return;
        }
        vorschau.src = bildUrl;
        vorschau.hidden = false;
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
        setzeProduktbildVorschau(produkt.bildUrl || '');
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
        setzeProduktbildVorschau('');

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

        const suche = adminState.bestellSuche;
        const gefilterteBestellungen = adminState.bestellungen.filter(function (bestellung) {
            const status = String(bestellung.status || 'NEU').toUpperCase();
            if (adminState.bestellStatus !== 'ALLE' && status !== adminState.bestellStatus) return false;
            if (!suche) return true;
            const positionen = bestellung.positionen || bestellung.items || [];
            const suchtext = [
                bestellung.id,
                bestellung.kundeId,
                status,
                bestellung.zahlungsart,
                bestellung.gutschein,
                ...positionen.map(function (position) {
                    return position.produktName || position.name || '';
                })
            ].join(' ').toLocaleLowerCase('de-DE');
            return suchtext.includes(suche);
        });
        const seitenGroesse = 10;
        const seitenAnzahl = Math.max(1, Math.ceil(gefilterteBestellungen.length / seitenGroesse));
        adminState.bestellSeite = Math.min(adminState.bestellSeite, seitenAnzahl - 1);

        const countLabel = document.getElementById('admin-orders-count');
        const pageLabel = document.getElementById('admin-orders-page');
        const prevBtn = document.getElementById('admin-orders-prev');
        const nextBtn = document.getElementById('admin-orders-next');
        if (countLabel) countLabel.textContent = gefilterteBestellungen.length + ' Bestellungen';
        if (pageLabel) pageLabel.textContent = 'Seite ' + (adminState.bestellSeite + 1) + ' von ' + seitenAnzahl;
        if (prevBtn) prevBtn.disabled = adminState.bestellSeite === 0;
        if (nextBtn) nextBtn.disabled = adminState.bestellSeite >= seitenAnzahl - 1;

        if (gefilterteBestellungen.length === 0) {
            const meldung = adminState.bestellungen.length === 0
                ? 'Keine Kundenbestellungen vorhanden. Nutze „+ Fake-Bestellung simulieren“ für ein Demo-Szenario.'
                : 'Keine Bestellungen entsprechen den gewählten Filtern.';
            container.appendChild(createEl('p', 'muted', meldung));
            return;
        }

        const statusOptionen = ['NEU', 'BEZAHLT', 'VERSENDET', 'STORNIERT'];
        const notizen = getAdminNotizen();
        const start = adminState.bestellSeite * seitenGroesse;
        const bestellungenAufSeite = gefilterteBestellungen.slice(start, start + seitenGroesse);

        bestellungenAufSeite.forEach(function (b) {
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