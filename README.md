# NothingRealToBuy – E-Commerce REST API & Referenz-Shop

**NothingRealToBuy** ist ein Fullstack-E-Commerce-Referenzprojekt auf Basis von **Java 21** und **Spring Boot 4**, kombiniert mit einer modularen **Vanilla-JS Single-Page-Application (SPA)** ohne Framework- oder Build-Overhead.

Das Projekt demonstriert praxisnahe Backend-Architektur für einen realistischen Online-Shop – von der rollenbasierten JWT-Authentifizierung und exakten kaufmännischen Preisberechnungen (`BigDecimal`) bis hin zu zeitgesteuerten SALE-Aktionen, Einzel-Gutschein-Validierung und DSGVO-konformer Bestellabwicklung.

---

## Funktionsumfang

### 1. Vier-Ansichten-SPA (ohne Seiten-Reload)
* **Shop-Katalog:** Produktsuche, Pagination, Sortierung, Filter-Chips (*Alle*, *SALE-Angebote*, *Sofort lieferbar*), farbige Bestands-Ampel und Live-Warenkorb-Vorschau.
* **Kasse & Warenkorb (`kasse.js`):** Mengensteuerung, Lieferadress-Formular, Zahlungsart-Auswahl und Gutschein-Einlösung (`SAVE10` = 10 %, `STUDENT20` = 20 %) mit serverseitiger Sperre gegen Gutschein-Kombinationen.
* **Meine Bestellungen:** Persönliche Bestellhistorie inklusive Zeitstempel, Lieferadresse, Zahlungsart und Bestellstatus.
* **Admin-Dashboard (`admin.js`):**
  * **Produkt-CRUD:** Anlegen, Bearbeiten und Löschen von Produkten inkl. Streichpreis (`alterPreis`) und optionalem Ablaufdatum (`saleBis`).
  * **Zeitgesteuerte SALE-Preise:** Automatische Rücksetzung abgelaufener Angebotspreise auf den ursprünglichen Preis per `@Scheduled`-Task sowie sofort beim Abruf.
  * **Bestellabwicklung & Simulation:** Statuswechsel (`NEU`, `BEZAHLT`, `VERSENDET`, `STORNIERT` mit automatischer Lager-Rückbuchung), interne Admin-Notizen sowie ein Demo-Szenario-Generator für Kundenbestellungen.
  * **Seiteninhalte:** Pflege von Hardware-Bundles und Showcase-Blöcken auf der Startseite.

---

## Architektur & Qualitätsmerkmale

* **Kaufmännische Präzision:** Durchgängige Verwendung von `BigDecimal` mit `RoundingMode.HALF_UP` für Preise, Rabatte und Gesamtsummen.
* **Saubere API-Verträge:** Unveränderliche Java `record`-DTOs für alle Request- und Response-Objekte sowie Bean Validation (`jakarta.validation`).
* **Stateless Security & RBAC:** Authentifizierung über JSON Web Tokens (JWT) mit Spring Security (`ROLE_KUNDE`, `ROLE_ADMIN`) und methodenbasierter Absicherung (`@PreAuthorize`).
* **DSGVO-Datensparsamkeit:** Pseudonymisierte Anzeige von Kundenbestellungen im Admin-Dashboard über die interne `kundeId` statt Klarnamen.
* **XSS- & Injection-Schutz:** Sicheres DOM-Rendering (`textContent` / HTML-Escaping) im Frontend sowie parametrisierte JPA-Queries im Backend.
* **Automatisierte Tests:** Unit-Tests (`ProduktServiceTest`, `BestellungServiceTest`) sowie Security-Integrationstests mit `MockMvc` (`SecurityIntegrationTest`).

---

## Tech-Stack

| Bereich | Technologien |
| :--- | :--- |
| **Backend** | Java 17 / 21, Spring Boot 4, Spring Web, Spring Data JPA, Spring Security (JWT) |
| **Datenbank** | H2 In-Memory Database (lokale Entwicklung & Tests) |
| **API-Doku** | Springdoc OpenAPI / Swagger UI |
| **Frontend** | HTML5, CSS3, Vanilla JavaScript (ES6+, modular ohne npm/Bundler) |
| **Build & Test** | Maven Wrapper (`mvnw`), JUnit 5, Mockito, Spring MockMvc |

---

## Schnellstart (Lokal ausführen)

### Voraussetzungen
* Java **17** oder **21**
* Kein separates Maven nötig (Maven Wrapper ist enthalten)

### 1. Repository klonen & starten
```bash
git clone https://github.com
cd spring-boot-ecommerce-api
./mvnw spring-boot:run
```
*(Unter Windows PowerShell: `.\mvnw.cmd spring-boot:run`)*

### 2. Anwendung & API-Dokumentation öffnen
* **Web-Shop (Frontend):** `http://localhost:8080`
* **Swagger UI (OpenAPI):** `http://localhost:8080/swagger-ui.html`

### 3. Tests ausführen
```bash
./mvnw test
```
*(Windows: `.\mvnw.cmd test`)*

---

## Demo-Zugänge & Gutscheincodes

Beim Start der Anwendung werden automatisch Demo-Konten und Beispielprodukte initialisiert:

| Rolle | Benutzername | Passwort | Berechtigungen |
| :--- | :--- | :--- | :--- |
| **Kunde** | `kunde` | `kunde123` | Warenkorb, Checkout, eigene Bestellungen einsehen |
| **Admin** | `admin` | `admin123` | Produkt-CRUD, SALE-Steuerung, alle Bestellungen verwalten |

**Verfügbare Gutscheincodes im Checkout (max. 1 Code pro Bestellung):**
* `SAVE10` – 10 % Rabatt auf den Warenkorb
* `STUDENT20` – 20 % Rabatt auf den Warenkorb

---

## Projektstruktur

```text
src/
├── main/
│   ├── java/com/example/ecommerce/
│   │   ├── config/          # Security-, JWT- & Daten-Initialisierung
│   │   ├── controller/      # REST-Controller (Auth, Produkte, Warenkorb, Bestellungen)
│   │   ├── dto/             # Java Record Request- & Response-DTOs
│   │   ├── exception/       # Globales Exception-Handling
│   │   ├── model/           # JPA-Entities & Enums (BestellStatus, Rolle)
│   │   ├── repository/      # Spring Data JPA Repositories
│   │   └── service/         # Geschäftslogik, Checkout, Rabatte & SALE-Scheduler
│   └── resources/
│       └── static/          # Vanilla-JS SPA (index.html, css/, js/, images/)
└── test/
    └── java/com/example/ecommerce/
        ├── service/         # Unit-Tests (ProduktServiceTest, BestellungServiceTest)
        └── SecurityIntegrationTest.java
```

---

## Lizenz

Dieses Projekt dient als Portfolio- und Referenzanwendung zu Demonstrations- und Lernzwecken.