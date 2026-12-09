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

    async function ladeWarenkorbVomServer() {
        if (!isLoggedIn()) {
            state.warenkorb = { items: [], gesamtpreis: 0 };
            return;
        }
        try {
            const response = await fetch('/api/warenkorb', {
                method: 'GET',
                headers: getAuthHeaders()
            });
            if (response.ok) {
                state.warenkorb = await response.json();
            }
        } catch (err) {
            console.error('Fehler beim Laden des Warenkorbs in der Kasse:', err);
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

        container.querySelectorAll('.js-qty-dec').forEach(btn => {
            btn.addEventListener('click', () => {
                const produktId = Number(btn.dataset.id);
                const aktuelleMenge = Number(btn.dataset.menge);
                bearbeiteWarenkorbButton(btn, produktId, Math.max(0, aktuelleMenge - 1));
            });
        });

        container.querySelectorAll('.js-qty-inc').forEach(btn => {
            btn.addEventListener('click', () => {
                const produktId = Number(btn.dataset.id);
                const aktuelleMenge = Number(btn.dataset.menge);
                bearbeiteWarenkorbButton(btn, produktId, aktuelleMenge + 1);
            });
        });

        container.querySelectorAll('.js-item-del').forEach(btn => {
            btn.addEventListener('click', () => {
                const produktId = Number(btn.dataset.id);
                bearbeiteWarenkorbButton(btn, produktId, 0);
            });
        });
    }

    async function bearbeiteWarenkorbButton(button, produktId, neueMenge) {
        const row = button.closest('.kasse-item-row');
        const buttons = row ? Array.from(row.querySelectorAll('button')) : [button];
        buttons.forEach(itemButton => { itemButton.disabled = true; });

        try {
            const response = neueMenge > 0
                ? await fetch('/api/warenkorb/items', {
                    method: 'POST',
                    headers: getAuthHeaders(),
                    body: JSON.stringify({ produktId, menge: neueMenge })
                })
                : await fetch(`/api/warenkorb/items/${produktId}`, {
                    method: 'DELETE',
                    headers: getAuthHeaders()
                });

            if (!response.ok) {
                const errData = await response.json().catch(() => ({}));
                throw new Error(errData.message || 'Warenkorb konnte nicht aktualisiert werden.');
            }

            state.warenkorb = await response.json();
            syncMitGlobalemAppState();
            renderWarenkorbTabelle();
            berechneUndRenderSummen();
            updateAuthStatusUI();
        } catch (err) {
            zeigeMeldung(err.message || 'Netzwerkfehler beim Aktualisieren des Warenkorbs.', 'error');
        } finally {
            if (row && row.isConnected) {
                buttons.forEach(itemButton => { itemButton.disabled = false; });
            }
        }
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
        render
    };
})();
