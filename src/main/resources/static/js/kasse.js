/**
 * Modul für die Ansicht "Kasse & Warenkorb" (#view-kasse).
 * Kapselt Warenkorb-Bearbeitung, Einzel-Gutschein-Logik und Checkout-Abschluss.
 */
(function () {
    'use strict';

    const GUELTIGE_GUTSCHEINE = {
        SAVE10: { prozent: 10, label: 'SAVE10 (10 % Rabatt)' },
        STUDENT20: { prozent: 20, label: 'STUDENT20 (20 % Rabatt)' }
    };

    const state = {
        warenkorb: { items: [], gesamtpreis: 0 },
        aktiverGutschein: null
    };
    let isUpdatingCart = false;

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
            headers['Authorization'] = `Bearer ${token}`;
        }
        return headers;
    }

    function isLoggedIn() {
        return Boolean(localStorage.getItem('jwt_token'));
    }

    function init() {
        const checkoutForm = document.getElementById('checkout-form');
        const btnApplyCoupon = document.getElementById('btn-apply-coupon');
        const btnRemoveCoupon = document.getElementById('btn-remove-coupon');
        const btnBackToShop = document.getElementById('btn-back-to-shop');
        const cartContainer = document.getElementById('kasse-cart-container');

        if (cartContainer) {
            cartContainer.addEventListener('click', handleWarenkorbClick);
        }
        if (checkoutForm) {
            checkoutForm.addEventListener('submit', handleCheckoutSubmit);
        }
        if (btnApplyCoupon) {
            btnApplyCoupon.addEventListener('click', handleApplyCoupon);
        }
        if (btnRemoveCoupon) {
            btnRemoveCoupon.addEventListener('click', handleRemoveCoupon);
        }
        if (btnBackToShop) {
            btnBackToShop.addEventListener('click', () => {
                if (typeof window.switchView === 'function') {
                    window.switchView('shop');
                }
            });
        }
    }

    async function render(aktuellerWarenkorb) {
        if (aktuellerWarenkorb) {
            state.warenkorb = aktuellerWarenkorb;
        } else {
            await ladeWarenkorbVomServer();
        }

        updateAuthStatusUI();
        renderWarenkorbTabelle();
        berechneUndRenderSummen();
    }

    async function ladeWarenkorbVomServer(zeigeFehler = true) {
        if (!isLoggedIn()) {
            state.warenkorb = { items: [], gesamtpreis: 0 };
            syncMitGlobalemAppState();
            return true;
        }
        try {
            const response = await fetch('/api/warenkorb', {
                method: 'GET',
                headers: getAuthHeaders()
            });
            if (!response.ok) {
                throw new Error(await warenkorbFehlermeldung(response, 'Warenkorb konnte nicht geladen werden.'));
            }
            state.warenkorb = await response.json();
            syncMitGlobalemAppState();
            return true;
        } catch (err) {
            if (zeigeFehler) {
                zeigeMeldung(err.message || 'Fehler beim Laden des Warenkorbs.', 'error');
            }
            return false;
        }
    }

    function updateAuthStatusUI() {
        const warningBox = document.getElementById('kasse-auth-warning');
        const submitBtn = document.getElementById('btn-submit-order');
        const loggedIn = isLoggedIn();
        const hatArtikel = Array.isArray(state.warenkorb.items) && state.warenkorb.items.length > 0;

        if (warningBox) {
            warningBox.hidden = loggedIn;
        }
        if (submitBtn) {
            submitBtn.disabled = !loggedIn || !hatArtikel;
        }
    }

    function renderWarenkorbTabelle() {
        const container = document.getElementById('kasse-cart-container');
        if (!container) return;

        const items = state.warenkorb.items || [];

        if (items.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <p>Dein Warenkorb enthält aktuell keine Artikel.</p>
                    <p class="muted">Wechsle zurück in den Shop-Katalog, um Produkte hinzuzufügen.</p>
                </div>
            `;
            setWarenkorbButtonsDisabled(isUpdatingCart || window.cartUpdateInProgress);
            return;
        }

        const rowsHtml = items.map(item => {
            const produktId = Number(item.produktId ?? item.id ?? item.produkt?.id);
            const bildUrl = item.bildUrl ? escapeHtml(item.bildUrl) : '/images/keyboard.png';
            const name = escapeHtml(item.produktName || item.name || 'Produkt');
            const einzelpreis = formatEuro(item.einzelpreis ?? item.preis);
            const zwischensumme = formatEuro(item.zwischensumme ?? ((item.einzelpreis || item.preis || 0) * item.menge));

            return `
                <div class="kasse-item-row" data-produkt-id="${escapeHtml(produktId)}">
                    <img src="${bildUrl}" alt="${name}" class="kasse-item-img">
                    <div class="kasse-item-info">
                        <strong>${name}</strong>
                        <span class="muted">Einzelpreis: ${einzelpreis}</span>
                    </div>
                    <div class="kasse-item-qty">
                        <button type="button" class="btn btn-outline btn-xs js-qty-dec" data-id="${escapeHtml(produktId)}" data-menge="${item.menge}" aria-label="Menge verringern">-</button>
                        <span class="qty-value">${escapeHtml(item.menge)}</span>
                        <button type="button" class="btn btn-outline btn-xs js-qty-inc" data-id="${escapeHtml(produktId)}" data-menge="${item.menge}" aria-label="Menge erhöhen">+</button>
                    </div>
                    <div class="kasse-item-subtotal">
                        <strong>${zwischensumme}</strong>
                    </div>
                    <button type="button" class="btn btn-danger btn-xs js-item-del" data-id="${escapeHtml(produktId)}" aria-label="Artikel entfernen">&times;</button>
                </div>
            `;
        }).join('');

        container.innerHTML = `<div class="kasse-items-list">${rowsHtml}</div>`;
        setWarenkorbButtonsDisabled(isUpdatingCart || window.cartUpdateInProgress);
    }

    function handleWarenkorbClick(event) {
        const button = event.target.closest('button');
        const container = event.currentTarget;
        if (!button || !container.contains(button) || isUpdatingCart || window.cartUpdateInProgress) return;

        const produktId = Number(button.dataset.id);
        if (!Number.isInteger(produktId)) return;
        const aktuelleMenge = Number(button.dataset.menge);

        if (button.classList.contains('js-qty-dec')) {
            aktualisiereWarenkorbPosition(produktId, Math.max(0, aktuelleMenge - 1));
        } else if (button.classList.contains('js-qty-inc')) {
            aktualisiereWarenkorbPosition(produktId, aktuelleMenge + 1);
        } else if (button.classList.contains('js-item-del')) {
            aktualisiereWarenkorbPosition(produktId, 0, 'DELETE');
        }
    }

    async function aktualisiereWarenkorbPosition(produktId, neueMenge, methode = 'POST') {
        if (isUpdatingCart || window.cartUpdateInProgress) return;
        isUpdatingCart = true;
        window.cartUpdateInProgress = true;
        setWarenkorbButtonsDisabled(true);

        try {
            const response = await fetch(
                methode === 'DELETE' ? `/api/warenkorb/items/${produktId}` : '/api/warenkorb/items',
                {
                    method: methode,
                    headers: getAuthHeaders(),
                    ...(methode === 'POST' ? { body: JSON.stringify({ produktId, menge: neueMenge }) } : {})
                }
            );

            if (!response.ok) {
                throw new Error(await warenkorbFehlermeldung(response, 'Warenkorb konnte nicht aktualisiert werden.'));
            }

            state.warenkorb = await response.json();
            syncMitGlobalemAppState();
        } catch (err) {
            zeigeMeldung(err.message || 'Netzwerkfehler beim Aktualisieren des Warenkorbs.', 'error');
            await ladeWarenkorbVomServer(false);
        } finally {
            isUpdatingCart = false;
            window.cartUpdateInProgress = false;
            renderWarenkorbTabelle();
            berechneUndRenderSummen();
            updateAuthStatusUI();
            setWarenkorbButtonsDisabled(false);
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

    function setWarenkorbButtonsDisabled(deaktiviert) {
        const container = document.getElementById('kasse-cart-container');
        if (container) {
            const sperreAktiv = deaktiviert || isUpdatingCart || window.cartUpdateInProgress;
            container.querySelectorAll('button').forEach(button => { button.disabled = sperreAktiv; });
        }
    }

    function updateWarenkorb(neuerWarenkorb) {
        state.warenkorb = neuerWarenkorb || { items: [], gesamtpreis: 0 };
        renderWarenkorbTabelle();
        berechneUndRenderSummen();
        updateAuthStatusUI();
    }

    function handleApplyCoupon() {
        const input = document.getElementById('checkout-gutschein');
        const feedback = document.getElementById('coupon-feedback');
        const btnRemove = document.getElementById('btn-remove-coupon');
        if (!input || !feedback) return;

        const code = input.value.trim().toUpperCase();

        if (!code) {
            feedback.textContent = 'Bitte gib einen Gutscheincode ein.';
            feedback.className = 'coupon-feedback text-danger';
            return;
        }

        if (state.aktiverGutschein) {
            feedback.textContent = `Es ist bereits ein Gutschein (${state.aktiverGutschein}) aktiv. Pro Bestellung ist nur ein Gutschein möglich.`;
            feedback.className = 'coupon-feedback text-danger';
            return;
        }

        if (!GUELTIGE_GUTSCHEINE[code]) {
            feedback.textContent = 'Ungültiger Gutscheincode. Verfügbar: SAVE10 oder STUDENT20.';
            feedback.className = 'coupon-feedback text-danger';
            return;
        }

        if (!hatRegulaereArtikel()) {
            feedback.textContent = 'Gutscheine können nicht auf bereits reduzierte SALE-Artikel angewendet werden.';
            feedback.className = 'coupon-feedback text-danger';
            return;
        }

        state.aktiverGutschein = code;
        input.value = code;
        input.readOnly = true;
        if (btnRemove) btnRemove.hidden = false;

        feedback.textContent = `Gutschein ${GUELTIGE_GUTSCHEINE[code].label} wurde aktiviert.`;
        feedback.className = 'coupon-feedback text-success';

        berechneUndRenderSummen();
    }

    function handleRemoveCoupon() {
        const input = document.getElementById('checkout-gutschein');
        const feedback = document.getElementById('coupon-feedback');
        const btnRemove = document.getElementById('btn-remove-coupon');

        state.aktiverGutschein = null;
        if (input) {
            input.value = '';
            input.readOnly = false;
        }
        if (btnRemove) btnRemove.hidden = true;
        if (feedback) {
            feedback.textContent = '';
            feedback.className = 'coupon-feedback';
        }

        berechneUndRenderSummen();
    }

    function berechneUndRenderSummen() {
        const subtotalEl = document.getElementById('kasse-subtotal');
        const discountRow = document.getElementById('kasse-discount-row');
        const discountCodeEl = document.getElementById('kasse-discount-code');
        const discountAmountEl = document.getElementById('kasse-discount-amount');
        const totalEl = document.getElementById('kasse-total');

        const zwischensumme = Number(state.warenkorb.gesamtpreis) || 0;
        let rabattBetrag = 0;
        const regulaereZwischensummeInCent = berechneRegulaereZwischensummeInCent();
        const feedback = document.getElementById('coupon-feedback');

        if (state.aktiverGutschein && !hatRegulaereArtikel()
                && (state.warenkorb.items || []).length > 0) {
            if (discountRow) discountRow.hidden = true;
            if (feedback) {
                feedback.textContent = 'Gutscheine können nicht auf bereits reduzierte SALE-Artikel angewendet werden.';
                feedback.className = 'coupon-feedback text-danger';
            }
        } else if (state.aktiverGutschein && GUELTIGE_GUTSCHEINE[state.aktiverGutschein] && zwischensumme > 0) {
            const prozent = GUELTIGE_GUTSCHEINE[state.aktiverGutschein].prozent;
            rabattBetrag = Math.round(regulaereZwischensummeInCent * prozent / 100) / 100;

            if (discountRow) discountRow.hidden = false;
            if (discountCodeEl) discountCodeEl.textContent = state.aktiverGutschein;
            if (discountAmountEl) discountAmountEl.textContent = '-' + formatEuro(rabattBetrag);
        } else {
            if (discountRow) discountRow.hidden = true;
        }

        const endsumme = Math.max(0, zwischensumme - rabattBetrag);

        if (subtotalEl) subtotalEl.textContent = formatEuro(zwischensumme);
        if (totalEl) totalEl.textContent = formatEuro(endsumme);
    }

    function istSaleArtikel(item) {
        return item.alterPreis != null && Number(item.alterPreis) > Number(item.einzelpreis ?? item.preis);
    }

    function berechneRegulaereZwischensummeInCent() {
        return (state.warenkorb.items || []).reduce((summeInCent, item) => {
            if (istSaleArtikel(item)) return summeInCent;
            const einzelpreis = Number(item.einzelpreis ?? item.preis) || 0;
            const menge = Number(item.menge) || 0;
            return summeInCent + Math.round(einzelpreis * 100) * menge;
        }, 0);
    }

    function hatRegulaereArtikel() {
        return (state.warenkorb.items || []).some(item => !istSaleArtikel(item));
    }

    async function handleCheckoutSubmit(event) {
        event.preventDefault();

        if (!isLoggedIn()) {
            zeigeMeldung('Bitte melde dich an, um die Bestellung abzuschließen.', 'error');
            return;
        }

        if (!state.warenkorb.items || state.warenkorb.items.length === 0) {
            zeigeMeldung('Dein Warenkorb ist leer.', 'error');
            return;
        }

        const submitBtn = document.getElementById('btn-submit-order');
        if (submitBtn) submitBtn.disabled = true;

        const payload = {
            empfaengerName: document.getElementById('checkout-empfaenger').value.trim(),
            strasse: document.getElementById('checkout-strasse').value.trim(),
            plz: document.getElementById('checkout-plz').value.trim(),
            ort: document.getElementById('checkout-ort').value.trim(),
            zahlungsart: document.getElementById('checkout-zahlungsart').value,
            gutschein: state.aktiverGutschein || null
        };

        try {
            const response = await fetch('/api/bestellungen/checkout', {
                method: 'POST',
                headers: getAuthHeaders(),
                body: JSON.stringify(payload)
            });

            if (!response.ok) {
                const errData = await response.json().catch(() => ({}));
                throw new Error(errData.message || 'Bestellung konnte nicht abgeschlossen werden.');
            }

            const bestellung = await response.json();

            event.target.reset();
            handleRemoveCoupon();
            state.warenkorb = { items: [], gesamtpreis: 0 };
            syncMitGlobalemAppState();

            zeigeMeldung(`Bestellung #${bestellung.id} erfolgreich abgeschlossen!`, 'success');

            if (typeof window.switchView === 'function') {
                window.switchView('bestellungen');
            }
        } catch (err) {
            zeigeMeldung(err.message || 'Fehler beim Checkout.', 'error');
        } finally {
            updateAuthStatusUI();
        }
    }

    function syncMitGlobalemAppState() {
        if (typeof window.updateGlobalCartState === 'function') {
            window.updateGlobalCartState(state.warenkorb);
        }
    }

    function zeigeMeldung(text, typ) {
        if (typeof window.showGlobalAlert === 'function') {
            window.showGlobalAlert(text, typ);
        } else {
            alert(text);
        }
    }

    window.KasseModule = {
        init,
        render,
        updateWarenkorb
    };
})();
