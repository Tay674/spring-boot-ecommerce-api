/**
 * Modul für den Paket- & Architektur-Showcase unten im Shop-Katalog (#showcase-section).
 * Liest dynamisch die vom Admin gepflegten Inhalte aus dem localStorage (nrtb_showcase_bundles).
 */
(function () {
    'use strict';

    const STORAGE_KEY_BUNDLES = 'nrtb_showcase_bundles';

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

    const ARCHITEKTUR_FEATURES = [
        {
            badge: 'Security',
            titel: 'Stateless JWT & RBAC',
            text: 'Rollenbasierte Zugriffskontrolle (KUNDE / ADMIN) mit Spring Security und Bearer-Tokens.'
        },
        {
            badge: 'Domain Logic',
            titel: 'BigDecimal & Bestands-Lock',
            text: 'Exakte kaufmännische Rundung und automatische Lager-Rückbuchung bei Stornierung.'
        },
        {
            badge: 'DSGVO',
            titel: 'Datensparsamkeit',
            text: 'Pseudonymisierte Bestellübersicht im Admin-Dashboard über die interne Kunden-ID.'
        }
    ];

    function escapeHtml(text) {
        if (text === null || text === undefined) return '';
        const div = document.createElement('div');
        div.textContent = String(text);
        return div.innerHTML;
    }

    function ladeAktiveBundles() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY_BUNDLES);
            if (!raw) return DEFAULT_BUNDLES;
            const parsed = JSON.parse(raw);
            return Array.isArray(parsed) ? parsed : DEFAULT_BUNDLES;
        } catch (e) {
            return DEFAULT_BUNDLES;
        }
    }

    window.renderShowcase = function () {
        const container = document.getElementById('showcase-section');
        if (!container) return;

        const bundles = ladeAktiveBundles();

        const bundlesHtml = bundles.length > 0
            ? bundles.map(b => `
                <article class="card showcase-bundle-card">
                    <div class="showcase-bundle-img-wrap">
                        <img src="${escapeHtml(b.bildUrl)}" alt="${escapeHtml(b.titel)}" class="showcase-bundle-img">
                    </div>
                    <div class="showcase-bundle-body">
                        <span class="badge-coupon">${escapeHtml(b.gutscheinTipp)}</span>
                        <h4>${escapeHtml(b.titel)}</h4>
                        <p class="muted">${escapeHtml(b.untertitel)}</p>
                        <small>${escapeHtml(b.vorteil)}</small>
                    </div>
                </article>
            `).join('')
            : `<p class="muted">Aktuell sind keine Aktionspakete hinterlegt.</p>`;

        const featuresHtml = ARCHITEKTUR_FEATURES.map(f => `
            <article class="card showcase-feature-card">
                <span class="badge-kunde">${escapeHtml(f.badge)}</span>
                <h4>${escapeHtml(f.titel)}</h4>
                <p class="muted">${escapeHtml(f.text)}</p>
            </article>
        `).join('');

        container.innerHTML = `
            <div class="showcase-block">
                <div class="view-header">
                    <div>
                        <h3>Empfohlene Hardware-Pakete</h3>
                        <p class="subtitle">Kombiniere deine Favoriten im Warenkorb und löse an der Kasse einen Einzel-Gutschein ein</p>
                    </div>
                </div>
                <div class="showcase-grid-2">
                    ${bundlesHtml}
                </div>
            </div>

            <div class="showcase-block mt-lg">
                <div class="view-header">
                    <div>
                        <h3>Technische Highlights (Portfolio-Referenz)</h3>
                        <p class="subtitle">Clean Architecture, Spring Boot 4, Java Records &amp; Vanilla ES6+</p>
                    </div>
                </div>
                <div class="showcase-grid-3">
                    ${featuresHtml}
                </div>
            </div>
        `;
    };

    document.addEventListener('DOMContentLoaded', window.renderShowcase);
})();