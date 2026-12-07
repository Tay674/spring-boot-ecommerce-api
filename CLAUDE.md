# CLAUDE.md – Projektrichtlinien für NothingRealToBuy

## 1. Projekt & Tech-Stack
- **Ziel:** E-Commerce Demo- & Referenzprojekt (*NothingRealToBuy*) zum aktiven Lernen und als Vorlage für spätere Kundenprojekte.
- **Backend:** Java 21, Spring Boot 4, Spring Data JPA, Spring Security (Stateless JWT mit `jjwt`), Springdoc OpenAPI, H2 (lokal), PostgreSQL (Docker).
- **Frontend:** Vanilla HTML5, CSS3 und JavaScript unter `src/main/resources/static/` (kein Node/npm/Framework-Overhead).
- **Sprache:** Fachbegriffe, Entities, Services, Controller und Fehlermeldungen auf **Deutsch** (`Produkt`, `Bestellung`, `Warenkorb`, `Benutzer`).

## 2. Architektur & Dateigrößen (Übersicht bewahren)
- **Paketstruktur:** `config`, `controller`, `dto`, `exception`, `model`, `repository`, `security`, `service`.
- **Kleine, fokussierte Dateien:** Dateien bewusst schlank und modular halten (Richtwert: max. ~150–250 Zeilen). Sobald eine Java-Klasse oder JS-Datei zu groß wird oder mehrere Verantwortlichkeiten übernimmt, rechtzeitig in logische Teilmodule aufteilen (z. B. `auth.js`, `produkte.js`, `warenkorb.js`, `admin.js`).
- **DTOs & Geldwerte:** Für Requests/Responses immer unveränderliche Java `record`-Klassen nutzen. Geldbeträge **immer** mit `java.math.BigDecimal` berechnen – niemals `double` oder `float`.
- **Transaktionen:** Bestellungen, Lagerbestand-Änderungen und Checkout immer mit `@Transactional` absichern.

## 3. Security, Datenschutz (DSGVO) & Code-Qualität
- **Authentifizierung & Rechte:** Stateless JWT (`Authorization: Bearer <token>`). Admin-Endpunkte konsequent mit `@PreAuthorize("hasRole('ADMIN')")` schützen. Passwörter ausschließlich mit `BCryptPasswordEncoder` speichern und niemals in Logs oder DTOs zurückgeben.
- **Injection- & XSS-Schutz:**
  - Backend: Nur Spring Data JPA / parametrisierte Queries nutzen (niemals SQL-Strings verketten) und alle Eingaben mit Bean Validation (`@Valid`, `@NotBlank`, `@Min`, `@DecimalMin`) prüfen.
  - Frontend: Benutzereingaben oder Produkttexte sicher rendern (`textContent` bevorzugen bzw. HTML-Sonderzeichen escapen), um Cross-Site-Scripting (XSS) zu verhindern.
- **DSGVO & Datensparsamkeit:** Nur notwendige Benutzerdaten speichern, keine sensiblen Daten (Tokens, Passwörter, E-Mails) in Konsolen-Logs ausgeben und bei echten Kundenprojekten immer an Impressum, Datenschutzerklärung, Cookie-/Storage-Transparenz und Löschbarkeit von Nutzerdaten denken.
- **Kein Over-Engineering:** Keine unnötigen Bibliotheken einführen, nur den konkret angeforderten Bereich ändern und nach Änderungen immer `./mvnw test` ausführen.

## 4. Arbeitsweise (Lern- & Tutor-Modus)
- Änderungen schrittweise, verständlich und sauber strukturiert umsetzen.
- Bei Sicherheitslücken, Bugs oder zu großen Dateien aktiv warnen und eine saubere Lösung vorschlagen.
