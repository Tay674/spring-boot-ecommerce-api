/**
 * Hauptmodul für NothingRealToBuy.
 * Steuert die 4 SPA-Ansichten, Authentifizierung, Shop-Katalog und Bestellhistorie.
 */
(function () {
    'use strict';

    const appState = {
        aktuelleView: 'shop',
        produkte: [],
        warenkorb: { items: [], gesamtpreis: 0 },
        seite: 0,
        seitenGroesse: 8,
        gesamtSeiten: 1,
        suchbegriff: '',
        aktiverFilter: 'ALLE',
        kategorieFilter: 'ALLE',
        sortierung: 'standard',
        authModus: 'login'
    };

    const KATEGORIE_LABELS = {
        EINGABEGERAETE: 'Eingabegeräte',
        ZUBEHOER: 'Zubehör',
        AUDIO: 'Audio',
        MONITORE: 'Monitore',
        SONSTIGES: 'Sonstiges'
    };

    let isUpdatingCart = false;
    window.cartUpdateInProgress = false;

    function formatEuro(wert) {
        const zahl = Number(wert) || 0;
        return zahl.toLocaleString('de-DE', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        }) + ' €';
    }

    function escapeHtml(text) {
        if (text === null || text === undefined) return '';
        const div = document.createElement('div');
        div.textContent = String(text);
        return div.innerHTML;
    }

    function getAuthHeaders() {
        const token = localStorage.getItem('jwt_token');
        const headers = { 'Content-Type': 'application/json' };
        if (token) {
            if (getUserInfo().loggedIn) {
                headers['Authorization'] = `Bearer ${token}`;
            } else {
                invalidiereSitzung();
            }
        }
        return headers;
    }

    function entferneSitzungsdaten() {
        localStorage.removeItem('jwt_token');
        localStorage.removeItem('jwt_rolle');
        appState.warenkorb = { items: [], gesamtpreis: 0 };
        if (typeof window.updateGlobalCartState === 'function') {
            window.updateGlobalCartState(appState.warenkorb);
        }
    }

    function invalidiereSitzung() {
        entferneSitzungsdaten();
        updateAuthUI();
    }

    async function fetchMitSitzung(url, optionen) {
        const response = await fetch(url, optionen);
        const pfad = typeof url === 'string' ? url : url.url;
        const geschuetzterPfad = pfad.startsWith('/api/warenkorb')
            || pfad.startsWith('/api/bestellungen/meine');
        const gespeicherterToken = localStorage.getItem('jwt_token');
        if (geschuetzterPfad && gespeicherterToken) {
            const user = getUserInfo();
            if (response.status === 401 || !user.loggedIn) {
                invalidiereSitzung();
            }
        }
        return response;
    }

    function parseJwtPayload(token) {
        try {
            const base64Url = token.split('.')[1];
            const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
            const jsonPayload = decodeURIComponent(
                atob(base64)
                    .split('')
                    .map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
                    .join('')
            );
            return JSON.parse(jsonPayload);
        } catch (e) {
            return null;
        }
    }

    function getUserInfo() {
        const token = localStorage.getItem('jwt_token');
        if (!token) {
            return { loggedIn: false, username: null, isAdmin: false };
        }
        const payload = parseJwtPayload(token);
        if (!payload || !Number.isFinite(payload.exp) || payload.exp * 1000 <= Date.now()) {
            entferneSitzungsdaten();
            return { loggedIn: false, username: null, isAdmin: false };
        }
        const username = payload.sub || 'Benutzer';
        const roleValues = [
            payload.role,
            payload.rolle,
            payload.roles,
            payload.authorities,
            localStorage.getItem('jwt_rolle')
        ];
        const isAdminByRole = roleValues.some(value => {
            const candidates = Array.isArray(value) ? value : [value];
            return candidates.some(candidate => {
                const role = typeof candidate === 'string'
                    ? candidate
                    : candidate && (candidate.authority || candidate.role || candidate.name);
                return typeof role === 'string'
                    && ['ADMIN', 'ROLE_ADMIN'].includes(role.toUpperCase());
            });
        });
        return {
            loggedIn: true,
            username,
            isAdmin: isAdminByRole || username.toLowerCase() === 'admin'
        };
    }

    window.showGlobalAlert = function (message, type = 'info') {
        const alertBox = document.getElementById('global-alert');
        if (!alertBox) return;

        alertBox.textContent = message;
        alertBox.className = `alert alert-${type}`;
        alertBox.hidden = false;

        clearTimeout(alertBox._hideTimer);
        alertBox._hideTimer = setTimeout(() => {
            alertBox.hidden = true;
        }, 4500);
    };

    /**
     * Schaltet zwischen den 4 Ansichten um: 'shop' | 'kasse' | 'bestellungen' | 'admin'
     */
    window.switchView = function (viewName) {
        const user = getUserInfo();

        if ((viewName === 'bestellungen' || viewName === 'admin') && !user.loggedIn) {
            window.showGlobalAlert('Bitte melde dich zuerst an.', 'warning');
            openAuthModal('login');
            return;
        }

        if (viewName === 'admin' && !user.isAdmin) {
            window.showGlobalAlert('Zugriff verweigert: Nur für Administratoren.', 'error');
            return;
        }

        appState.aktuelleView = viewName;

        document.querySelectorAll('.app-view').forEach(section => {
            section.hidden = (section.id !== `view-${viewName}`);
        });

        document.querySelectorAll('.nav-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.view === viewName);
        });

        if (viewName === 'shop') {
            ladeProdukte();
            ladeWarenkorb();
        } else if (viewName === 'kasse' && window.KasseModule) {
            window.KasseModule.render(appState.warenkorb);
        } else if (viewName === 'bestellungen') {
            ladeMeineBestellungen();
        } else if (viewName === 'admin' && window.AdminModule) {
            window.AdminModule.render();
        }
    };

    window.updateGlobalCartState = function (neuerWarenkorb) {
        appState.warenkorb = neuerWarenkorb || { items: [], gesamtpreis: 0 };
        renderMiniCart();
        updateNavCartBadge();
        if (window.KasseModule && typeof window.KasseModule.updateWarenkorb === 'function') {
            window.KasseModule.updateWarenkorb(appState.warenkorb);
        }
    };

    function updateAuthUI() {
        const user = getUserInfo();
        const statusLabel = document.getElementById('user-status-label');
        const btnOpenAuth = document.getElementById('btn-open-auth');
        const btnLogout = document.getElementById('btn-logout');
        const navBestellungen = document.getElementById('nav-bestellungen');
        const navAdmin = document.getElementById('nav-admin');

        if (user.loggedIn) {
            if (statusLabel) {
                statusLabel.textContent = user.isAdmin
                    ? `Angemeldet: ${user.username} (Admin)`
                    : `Angemeldet: ${user.username}`;
            }
            if (btnOpenAuth) btnOpenAuth.hidden = true;
            if (btnLogout) btnLogout.hidden = false;
            if (navBestellungen) navBestellungen.hidden = false;
            if (navAdmin) navAdmin.hidden = !user.isAdmin;
        } else {
            if (statusLabel) statusLabel.textContent = 'Gastmodus';
            if (btnOpenAuth) btnOpenAuth.hidden = false;
            if (btnLogout) btnLogout.hidden = true;
            if (navBestellungen) navBestellungen.hidden = true;
            if (navAdmin) navAdmin.hidden = true;

            if (appState.aktuelleView === 'bestellungen' || appState.aktuelleView === 'admin') {
                window.switchView('shop');
            }
        }
    }

    function openAuthModal(modus = 'login') {
        const panel = document.getElementById('auth-panel');
        if (!panel) return;
        setAuthModus(modus);
        panel.hidden = false;
    }

    function closeAuthModal() {
        const panel = document.getElementById('auth-panel');
        const form = document.getElementById('auth-form');
        if (panel) panel.hidden = true;
        if (form) form.reset();
    }

    function setAuthModus(modus) {
        appState.authModus = modus;
        const tabLogin = document.getElementById('tab-login');
        const tabRegister = document.getElementById('tab-register');
        const submitBtn = document.getElementById('auth-submit-btn');

        if (tabLogin) tabLogin.classList.toggle('active', modus === 'login');
        if (tabRegister) tabRegister.classList.toggle('active', modus === 'register');
        if (submitBtn) {
            submitBtn.textContent = modus === 'login' ? 'Anmelden' : 'Konto erstellen';
        }
    }

    async function handleAuthSubmit(event) {
        event.preventDefault();
        const username = document.getElementById('auth-username').value.trim();
        const password = document.getElementById('auth-password').value;

        const endpoint = appState.authModus === 'login'
            ? '/api/auth/login'
            : '/api/auth/register';

        try {
            const response = await fetch(endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password })
            });

            if (!response.ok) {
                const err = await response.json().catch(() => ({}));
                throw new Error(err.message || 'Authentifizierung fehlgeschlagen.');
            }

            const data = await response.json();
            if (data.token) {
                localStorage.setItem('jwt_token', data.token);
                const rolle = data.rolle || data.role;
                if (typeof rolle === 'string') {
                    localStorage.setItem('jwt_rolle', rolle);
                } else {
                    localStorage.removeItem('jwt_rolle');
                }
            }

            closeAuthModal();
            updateAuthUI();
            await ladeWarenkorb();

            if (appState.aktuelleView === 'kasse' && window.KasseModule) {
                window.KasseModule.render(appState.warenkorb);
            }

            window.showGlobalAlert(`Willkommen, ${username}!`, 'success');
        } catch (err) {
            window.showGlobalAlert(err.message, 'error');
        }
    }

    function handleLogout() {
        localStorage.removeItem('jwt_token');
        localStorage.removeItem('jwt_rolle');
        appState.warenkorb = { items: [], gesamtpreis: 0 };
        updateAuthUI();
        renderMiniCart();
        updateNavCartBadge();
        window.switchView('shop');
        window.showGlobalAlert('Erfolgreich abgemeldet.', 'info');
    }

    // =========================================================
    // ANSICHT 1: SHOP-KATALOG & WARENKORB-VORSCHAU
    // =========================================================

    async function ladeProdukte() {
        try {
            const params = new URLSearchParams({
                page: appState.seite,
                size: appState.seitenGroesse
            });
            if (appState.suchbegriff) {
                params.set('suche', appState.suchbegriff);
            }
            if (appState.kategorieFilter !== 'ALLE') {
                params.set('kategorie', appState.kategorieFilter);
            }

            const response = await fetch(`/api/produkte?${params.toString()}`);
            if (!response.ok) {
                throw new Error('Produkte konnten nicht geladen werden.');
            }

            const data = await response.json();
            if (Array.isArray(data)) {
                appState.produkte = data;
                appState.gesamtSeiten = 1;
            } else {
                appState.produkte = data.content || [];
                appState.gesamtSeiten = data.totalPages || 1;
            }

            renderProduktGrid();
            updatePaginationUI();
        } catch (err) {
            window.showGlobalAlert(err.message, 'error');
        }
    }

    function getGefilterteUndSortierteProdukte() {
        let liste = [...appState.produkte];

        if (appState.aktiverFilter === 'SALE') {
            liste = liste.filter(p => p.alterPreis && Number(p.alterPreis) > Number(p.preis));
        } else if (appState.aktiverFilter === 'VERFUEGBAR') {
            liste = liste.filter(p => Number(p.lagerbestand) > 0);
        }

        if (appState.kategorieFilter !== 'ALLE') {
            liste = liste.filter(p => (p.kategorie || 'SONSTIGES') === appState.kategorieFilter);
        }

        if (appState.sortierung === 'preis-asc') {
            liste.sort((a, b) => Number(a.preis) - Number(b.preis));
        } else if (appState.sortierung === 'preis-desc') {
            liste.sort((a, b) => Number(b.preis) - Number(a.preis));
        } else if (appState.sortierung === 'name-asc') {
            liste.sort((a, b) => String(a.name).localeCompare(String(b.name), 'de'));
        }

        return liste;
    }

    function getBestandsBadgeHtml(bestand) {
        if (bestand <= 0) {
            return '<span class="stock-badge stock-red">Ausverkauft</span>';
        }
        if (bestand < 3) {
            return '<span class="stock-badge stock-red">Nur noch ' + bestand + ' auf Lager!</span>';
        }
        if (bestand < 10) {
            return '<span class="stock-badge stock-yellow">Nur noch ' + bestand + ' auf Lager</span>';
        }
        return '<span class="stock-badge stock-green">Auf Lager (' + bestand + ')</span>';
    }

    function renderProduktGrid() {
        const grid = document.getElementById('product-grid');
        if (!grid) return;

        const produkte = getGefilterteUndSortierteProdukte();

        if (produkte.length === 0) {
            grid.innerHTML = '<div class="empty-state"><p>Keine Produkte für deine Filterauswahl gefunden.</p></div>';
            return;
        }

        grid.innerHTML = produkte.map(p => {
            const bildUrl = p.bildUrl ? escapeHtml(p.bildUrl) : '/images/keyboard.png';
            const name = escapeHtml(p.name);
            const beschreibung = escapeHtml(p.beschreibung || '');
            const bestand = Number(p.lagerbestand) || 0;
            const istSale = p.alterPreis && Number(p.alterPreis) > Number(p.preis);

            const saleBadge = istSale ? '<span class="badge-sale">SALE</span>' : '';
            const preisHtml = istSale
                ? '<span class="old-price">' + formatEuro(p.alterPreis) + '</span> <strong class="current-price sale-price">' + formatEuro(p.preis) + '</strong>'
                : '<strong class="current-price">' + formatEuro(p.preis) + '</strong>';

            const stockBadge = getBestandsBadgeHtml(bestand);
            const kategorie = KATEGORIE_LABELS[p.kategorie] || p.kategorie || 'Sonstiges';
            const disabledAttr = bestand <= 0 ? 'disabled' : '';
            const btnText = bestand > 0 ? 'In den Warenkorb' : 'Nicht verfügbar';

            return (
                '<article class="product-card">' +
                    '<div class="product-img-wrap">' +
                        saleBadge +
                        '<img src="' + bildUrl + '" alt="' + name + '" class="product-img">' +
                    '</div>' +
                    '<div class="product-body">' +
                        '<h3 class="product-title">' + name + '</h3>' +
                        '<span class="badge-category">' + escapeHtml(kategorie) + '</span>' +
                        '<p class="product-desc">' + beschreibung + '</p>' +
                        '<div class="product-meta">' +
                            '<div class="product-price-box">' + preisHtml + '</div>' +
                            stockBadge +
                        '</div>' +
                        '<button type="button" class="btn btn-primary btn-block js-add-to-cart" data-id="' + escapeHtml(p.id) + '" ' + disabledAttr + '>' +
                            btnText +
                        '</button>' +
                    '</div>' +
                '</article>'
            );
        }).join('');

        grid.querySelectorAll('.js-add-to-cart').forEach(btn => {
            btn.addEventListener('click', () => {
                const produktId = Number(btn.dataset.id);
                fuegeZuWarenkorbHinzu(produktId, 1);
            });
        });
    }

    function updatePaginationUI() {
        const prevBtn = document.getElementById('btn-prev-page');
        const nextBtn = document.getElementById('btn-next-page');
        const indicator = document.getElementById('page-indicator');

        if (indicator) {
            indicator.textContent = `Seite ${appState.seite + 1} von ${Math.max(1, appState.gesamtSeiten)}`;
        }
        if (prevBtn) prevBtn.disabled = appState.seite <= 0;
        if (nextBtn) nextBtn.disabled = appState.seite + 1 >= appState.gesamtSeiten;
    }

    async function ladeWarenkorb(zeigeFehler = true) {
        const user = getUserInfo();
        if (!user.loggedIn) {
            window.updateGlobalCartState({ items: [], gesamtpreis: 0 });
            return true;
        }

        try {
            const response = await fetchMitSitzung('/api/warenkorb', {
                headers: getAuthHeaders()
            });
            if (!response.ok) {
                throw new Error(await warenkorbFehlermeldung(response, 'Warenkorb konnte nicht geladen werden.'));
            }
            window.updateGlobalCartState(await response.json());
            return true;
        } catch (err) {
            if (zeigeFehler) {
                window.showGlobalAlert(err.message || 'Fehler beim Laden des Warenkorbs.', 'error');
            }
            return false;
        }
    }

    async function fuegeZuWarenkorbHinzu(produktId, deltaMenge) {
        if (isUpdatingCart || window.cartUpdateInProgress) return;
        const user = getUserInfo();
        if (!user.loggedIn) {
            window.showGlobalAlert('Bitte melde dich an, um Artikel in den Warenkorb zu legen.', 'warning');
            openAuthModal('login');
            return;
        }

        const bestehend = (appState.warenkorb.items || []).find(i => Number(i.produktId) === produktId);
        const zielMenge = (bestehend ? Number(bestehend.menge) : 0) + deltaMenge;
        await aktualisiereWarenkorbMenge(produktId, zielMenge);
    }

    async function aktualisiereWarenkorbMenge(produktId, neueMenge, methode = 'POST') {
        if (isUpdatingCart || window.cartUpdateInProgress) return;
        isUpdatingCart = true;
        window.cartUpdateInProgress = true;
        setMiniCartButtonsDisabled(true);

        try {
            const response = await fetchMitSitzung(
                methode === 'DELETE' ? '/api/warenkorb/items/' + produktId : '/api/warenkorb/items',
                {
                    method: methode,
                    headers: getAuthHeaders(),
                    ...(methode === 'POST' ? { body: JSON.stringify({ produktId, menge: neueMenge }) } : {})
                }
            );

            if (!response.ok) {
                throw new Error(await warenkorbFehlermeldung(response, 'Warenkorb konnte nicht aktualisiert werden.'));
            }

            window.updateGlobalCartState(await response.json());
        } catch (err) {
            window.showGlobalAlert(err.message || 'Warenkorb konnte nicht aktualisiert werden.', 'error');
            await ladeWarenkorb(false);
        } finally {
            isUpdatingCart = false;
            window.cartUpdateInProgress = false;
            renderMiniCart();
            setMiniCartButtonsDisabled(false);
        }
    }

    async function warenkorbFehlermeldung(response, fallback) {
        if (response.status === 401 || response.status === 403) {
            return 'Deine Sitzung ist abgelaufen oder nicht mehr gültig. Bitte melde dich erneut an.';
        }
        const daten = await response.json().catch(() => ({}));
        const fehler = daten.message || daten.detail || daten.fehler;
        if (typeof fehler === 'string') return fehler;
        if (fehler && typeof fehler === 'object') return Object.values(fehler).join(' ');
        return fallback;
    }

    function setMiniCartButtonsDisabled(deaktiviert) {
        const container = document.getElementById('mini-cart-items');
        if (container) {
            const sperreAktiv = deaktiviert || isUpdatingCart || window.cartUpdateInProgress;
            container.querySelectorAll('button').forEach(button => { button.disabled = sperreAktiv; });
        }
    }

    function handleMiniCartClick(event) {
        const button = event.target.closest('button');
        if (!button || !event.currentTarget.contains(button) || isUpdatingCart || window.cartUpdateInProgress) return;

        const produktId = Number(button.dataset.id);
        if (!Number.isInteger(produktId)) return;
        const menge = Number(button.dataset.menge);

        if (button.classList.contains('js-mini-cart-dec')) {
            aktualisiereWarenkorbMenge(produktId, Math.max(0, menge - 1));
        } else if (button.classList.contains('js-mini-cart-inc')) {
            aktualisiereWarenkorbMenge(produktId, menge + 1);
        } else if (button.classList.contains('js-mini-cart-del')) {
            aktualisiereWarenkorbMenge(produktId, 0, 'DELETE');
        }
    }

    function updateNavCartBadge() {
        const badge = document.getElementById('nav-cart-count');
        if (!badge) return;
        const gesamtMenge = (appState.warenkorb.items || [])
            .reduce((sum, item) => sum + (Number(item.menge) || 0), 0);
        badge.textContent = gesamtMenge;
    }

    function renderMiniCart() {
        const listEl = document.getElementById('mini-cart-items');
        const totalEl = document.getElementById('mini-cart-total');
        if (!listEl || !totalEl) return;

        const items = appState.warenkorb.items || [];
        totalEl.textContent = formatEuro(appState.warenkorb.gesamtpreis);

        if (items.length === 0) {
            listEl.innerHTML = `<p class="muted">Dein Warenkorb ist leer.</p>`;
            setMiniCartButtonsDisabled(isUpdatingCart || window.cartUpdateInProgress);
            return;
        }

        listEl.innerHTML = items.map(item => {
            const produktId = Number(item.produktId ?? item.id ?? item.produkt?.id);
            const menge = Number(item.menge) || 0;
            const name = escapeHtml(item.produktName || item.name || 'Artikel');
            const preis = formatEuro(item.zwischensumme ?? ((item.einzelpreis || item.preis || 0) * item.menge));
            return `
                <div class="mini-cart-item" data-produkt-id="${escapeHtml(produktId)}">
                    <div class="mini-cart-item-info">
                        <span>${name}</span>
                        <strong>${preis}</strong>
                    </div>
                    <div class="mini-cart-controls" aria-label="Menge für ${name} ändern">
                        <button type="button" class="mini-cart-qty-button js-mini-cart-dec" data-id="${escapeHtml(produktId)}" data-menge="${menge}" aria-label="Menge verringern">-</button>
                        <span class="mini-cart-qty">${escapeHtml(menge)}</span>
                        <button type="button" class="mini-cart-qty-button js-mini-cart-inc" data-id="${escapeHtml(produktId)}" data-menge="${menge}" aria-label="Menge erhöhen">+</button>
                        <button type="button" class="mini-cart-qty-button mini-cart-remove js-mini-cart-del" data-id="${escapeHtml(produktId)}" aria-label="Artikel entfernen">&times;</button>
                    </div>
                </div>
            `;
        }).join('');
        setMiniCartButtonsDisabled(isUpdatingCart || window.cartUpdateInProgress);
    }
    // =========================================================
    // ANSICHT 3: MEINE BESTELLUNGEN
    // =========================================================

    async function ladeMeineBestellungen() {
        const container = document.getElementById('orders-list');
        if (!container) return;

        container.innerHTML = `<p class="muted">Bestellungen werden geladen...</p>`;

        try {
            const response = await fetchMitSitzung('/api/bestellungen/meine', {
                headers: getAuthHeaders()
            });

            if (!response.ok) {
                throw new Error('Bestellungen konnten nicht geladen werden.');
            }

            const bestellungen = await response.json();
            renderMeineBestellungen(Array.isArray(bestellungen) ? bestellungen : []);
        } catch (err) {
            container.innerHTML = `<div class="alert alert-error">${escapeHtml(err.message)}</div>`;
        }
    }

    function renderMeineBestellungen(bestellungen) {
        const container = document.getElementById('orders-list');
        if (!container) return;

        if (bestellungen.length === 0) {
            container.innerHTML = `
                <div class="card empty-state">
                    <p>Du hast bisher noch keine Bestellungen aufgegeben.</p>
                </div>
            `;
            return;
        }

        container.innerHTML = bestellungen.map(b => {
            const status = escapeHtml(b.status || 'NEU');
            const datum = b.bestelltAm
                ? new Date(b.bestelltAm).toLocaleString('de-DE')
                : '';

            const empfaenger = escapeHtml(b.empfaengerName || '-');
            const adresse = `${escapeHtml(b.strasse || '')}, ${escapeHtml(b.plz || '')} ${escapeHtml(b.ort || '')}`.trim();
            const zahlungsart = escapeHtml(b.zahlungsart || '-');

            const positionenHtml = (b.positionen || b.items || []).map(pos => {
                const posName = escapeHtml(pos.produktName || pos.name || 'Artikel');
                const menge = Number(pos.menge) || 1;
                const preis = formatEuro(pos.einzelpreis ?? pos.preis ?? 0);
                return `<li>${menge}&times; ${posName} (${preis})</li>`;
            }).join('');

            return `
                <article class="card order-card">
                    <div class="order-card-header">
                        <div>
                            <h3>Bestellung #${escapeHtml(b.id)}</h3>
                            <small class="muted">${escapeHtml(datum)}</small>
                        </div>
                        <div class="order-badges">
                            <span class="status-badge status-${status.toLowerCase()}">${status}</span>
                            ${b.gutschein ? `<span class="badge-coupon">Gutschein: ${escapeHtml(b.gutschein)}</span>` : ''}
                        </div>
                    </div>

                    <div class="order-details-grid">
                        <div>
                            <strong>Lieferadresse:</strong>
                            <p>${empfaenger}<br>${adresse}</p>
                        </div>
                        <div>
                            <strong>Zahlungsart:</strong>
                            <p>${zahlungsart}</p>
                        </div>
                        <div>
                            <strong>Gesamtsumme:</strong>
                            <p class="order-total">${formatEuro(b.gesamtpreis)}</p>
                        </div>
                    </div>

                    <div class="order-items-box">
                        <strong>Bestellte Artikel:</strong>
                        <ul>${positionenHtml}</ul>
                    </div>
                </article>
            `;
        }).join('');
    }

    // =========================================================
    // INITIALISIERUNG & EVENT-BINDING
    // =========================================================

    function initNavigation() {
        document.querySelectorAll('.nav-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const zielView = btn.dataset.view;
                if (zielView) {
                    window.switchView(zielView);
                }
            });
        });

        const brandLogo = document.getElementById('brand-logo');
        if (brandLogo) {
            brandLogo.addEventListener('click', () => window.switchView('shop'));
        }

        const btnGotoKasse = document.getElementById('btn-goto-kasse');
        if (btnGotoKasse) {
            btnGotoKasse.addEventListener('click', () => window.switchView('kasse'));
        }

        const btnRefreshOrders = document.getElementById('btn-refresh-orders');
        if (btnRefreshOrders) {
            btnRefreshOrders.addEventListener('click', ladeMeineBestellungen);
        }
    }

    function initAuthEvents() {
        const btnOpenAuth = document.getElementById('btn-open-auth');
        const btnCloseAuth = document.getElementById('btn-close-auth');
        const btnLogout = document.getElementById('btn-logout');
        const tabLogin = document.getElementById('tab-login');
        const tabRegister = document.getElementById('tab-register');
        const authForm = document.getElementById('auth-form');

        if (btnOpenAuth) btnOpenAuth.addEventListener('click', () => openAuthModal('login'));
        if (btnCloseAuth) btnCloseAuth.addEventListener('click', closeAuthModal);
        if (btnLogout) btnLogout.addEventListener('click', handleLogout);
        if (tabLogin) tabLogin.addEventListener('click', () => setAuthModus('login'));
        if (tabRegister) tabRegister.addEventListener('click', () => setAuthModus('register'));
        if (authForm) authForm.addEventListener('submit', handleAuthSubmit);
    }

    function initCatalogControls() {
        const searchInput = document.getElementById('search-input');
        const categoryFilter = document.getElementById('category-filter');
        const sortSelect = document.getElementById('sort-select');
        const miniCartItems = document.getElementById('mini-cart-items');
        const btnPrev = document.getElementById('btn-prev-page');
        const btnNext = document.getElementById('btn-next-page');

        if (searchInput) {
            let debounceTimer;
            searchInput.addEventListener('input', () => {
                clearTimeout(debounceTimer);
                debounceTimer = setTimeout(() => {
                    appState.suchbegriff = searchInput.value.trim();
                    appState.seite = 0;
                    ladeProdukte();
                }, 300);
            });
        }

        if (sortSelect) {
            sortSelect.addEventListener('change', () => {
                appState.sortierung = sortSelect.value;
                renderProduktGrid();
            });
        }

        if (categoryFilter) {
            categoryFilter.addEventListener('change', () => {
                appState.kategorieFilter = categoryFilter.value || 'ALLE';
                appState.seite = 0;
                ladeProdukte();
            });
        }
        if (miniCartItems) {
            miniCartItems.addEventListener('click', handleMiniCartClick);
        }

        document.querySelectorAll('#filter-chips .chip').forEach(chip => {
            chip.addEventListener('click', () => {
                document.querySelectorAll('#filter-chips .chip').forEach(c => c.classList.remove('active'));
                chip.classList.add('active');
                appState.aktiverFilter = chip.dataset.filter || 'ALLE';
                renderProduktGrid();
            });
        });

        if (btnPrev) {
            btnPrev.addEventListener('click', () => {
                if (appState.seite > 0) {
                    appState.seite--;
                    ladeProdukte();
                }
            });
        }

        if (btnNext) {
            btnNext.addEventListener('click', () => {
                if (appState.seite + 1 < appState.gesamtSeiten) {
                    appState.seite++;
                    ladeProdukte();
                }
            });
        }
    }

    document.addEventListener('DOMContentLoaded', () => {
        initNavigation();
        initAuthEvents();
        initCatalogControls();

        if (window.KasseModule && typeof window.KasseModule.init === 'function') {
            window.KasseModule.init();
        }
        if (window.AdminModule && typeof window.AdminModule.init === 'function') {
            window.AdminModule.init();
        }

        updateAuthUI();
        window.switchView('shop');
    });
})();
