package com.example.ecommerce.serviceTest;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;

import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.time.LocalDateTime;

import javax.imageio.ImageIO;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.example.ecommerce.model.Benutzer;
import com.example.ecommerce.model.BestellPosition;
import com.example.ecommerce.model.BestellStatus;
import com.example.ecommerce.model.Bestellung;
import com.example.ecommerce.model.Produkt;
import com.example.ecommerce.model.ProduktKategorie;
import com.example.ecommerce.model.Rolle;
import com.example.ecommerce.model.Warenkorb;
import com.example.ecommerce.model.WarenkorbItem;
import com.example.ecommerce.repository.BenutzerRepository;
import com.example.ecommerce.repository.BestellungRepository;
import com.example.ecommerce.repository.ProduktRepository;
import com.example.ecommerce.repository.WarenkorbRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

@SpringBootTest
@Transactional
class SecurityIntegrationTest {

    @Autowired
    private WebApplicationContext context;

    @Autowired
    private BenutzerRepository benutzerRepository;

    @Autowired
    private ProduktRepository produktRepository;

    @Autowired
    private WarenkorbRepository warenkorbRepository;

    @Autowired
    private BestellungRepository bestellungRepository;

    @Value("${app.upload-dir:uploads/images}")
    private String uploadDirectory;

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final List<Path> uploadedTestImages = new ArrayList<>();

    private MockMvc mockMvc;

    @BeforeEach
    void setup() {
        mockMvc = MockMvcBuilders
                .webAppContextSetup(context)
                .apply(springSecurity())
                .build();
    }

    @AfterEach
    void entferneTestbilder() throws IOException {
        for (Path testbild : uploadedTestImages) {
            Files.deleteIfExists(testbild);
        }
        uploadedTestImages.clear();
    }

    @Test
    void produktkatalogIstOeffentlichErreichbar() throws Exception {
        mockMvc.perform(get("/api/produkte"))
                .andExpect(status().isOk())
                .andExpect(header().string("X-Frame-Options", "DENY"))
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(header().string("Referrer-Policy", "strict-origin-when-cross-origin"))
                .andExpect(jsonPath("$.content").isArray());
    }

    @Test
    void registrierungLehntPasswoerterAusserhalbDerLaengeAb() throws Exception {
        for (String passwort : List.of("kurz123", "x".repeat(73))) {
            String body = objectMapper.writeValueAsString(java.util.Map.of(
                    "username", "neuer-kunde",
                    "email", "neuer-kunde@example.test",
                    "password", passwort));
            mockMvc.perform(post("/api/auth/register")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(body))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.password").exists());
        }
    }

    @Test
    void loginBegrenztAnfragenProIpAufZehnProMinute() throws Exception {
        String body = """
                {"username":"nicht-vorhanden","password":"ungueltig123"}
                """;
        for (int i = 0; i < 10; i++) {
            mockMvc.perform(post("/api/auth/login")
                            .with(anfrage -> {
                                anfrage.setRemoteAddr("198.51.100.27");
                                return anfrage;
                            })
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(body))
                    .andExpect(status().isUnauthorized());
        }

        mockMvc.perform(post("/api/auth/login")
                        .with(anfrage -> {
                            anfrage.setRemoteAddr("198.51.100.27");
                            return anfrage;
                        })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.fehler").exists());
    }

    @Test
    void interneFehlerAntwortEnthaeltKeineStacktraceOderSqlDetails() throws Exception {
        String body = mockMvc.perform(get("/api/produkte")
                        .param("sort", "nichtVorhandenesProduktfeld"))
                .andExpect(status().isInternalServerError())
                .andReturn()
                .getResponse()
                .getContentAsString()
                .toLowerCase(java.util.Locale.ROOT);

        assertFalse(body.contains("stacktrace"));
        assertFalse(body.contains("java.lang"));
        assertFalse(body.contains("select "));
        assertFalse(body.contains("org.hibernate"));
        assertTrue(body.contains("interner serverfehler"));
    }

    @Test
    void unauthentifizierterCheckoutWirdAbgelehnt() throws Exception {
        String body = """
                {
                  "empfaengerName": "Gast",
                  "strasse": "Testweg 1",
                  "plz": "45657",
                  "ort": "Recklinghausen",
                  "zahlungsart": "PAYPAL"
                }
                """;

        mockMvc.perform(post("/api/bestellungen/checkout")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isForbidden());
    }

    @Test
    void normalerKundeDarfKeineAdminBestellungenSehen() throws Exception {
        mockMvc.perform(get("/api/bestellungen/alle")
                        .with(user("kunde1").roles("CUSTOMER")))
                .andExpect(status().isForbidden());
    }

    @Test
    void adminDarfAlleBestellungenAbrufen() throws Exception {
        mockMvc.perform(get("/api/bestellungen/alle")
                        .with(user("admin").roles("ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isArray());
    }

    @Test
    void warenkorbPostSetztMengeUndMengeNullEntferntPosition() throws Exception {
        Benutzer kunde = erstelleKundenkonto();
        Produkt produkt = erstelleProdukt("Cart-Post-Produkt", 8, ProduktKategorie.ZUBEHOER);

        mockMvc.perform(post("/api/warenkorb/items")
                        .with(user(kunde.getUsername()).roles("CUSTOMER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(warenkorbRequest(produkt.getId(), 2)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].produktId").value(produkt.getId()))
                .andExpect(jsonPath("$.items[0].menge").value(2));

        mockMvc.perform(post("/api/warenkorb/items")
                        .with(user(kunde.getUsername()).roles("CUSTOMER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(warenkorbRequest(produkt.getId(), 4)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].menge").value(4));

        mockMvc.perform(post("/api/warenkorb/items")
                        .with(user(kunde.getUsername()).roles("CUSTOMER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(warenkorbRequest(produkt.getId(), 3)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].menge").value(3));

        mockMvc.perform(post("/api/warenkorb/items")
                        .with(user(kunde.getUsername()).roles("CUSTOMER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(warenkorbRequest(produkt.getId(), 0)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items").isEmpty())
                .andExpect(jsonPath("$.gesamtpreis").value(0));
    }

    @Test
    void warenkorbDeleteEntferntPositionMitAktualisierterResponse() throws Exception {
        Benutzer kunde = erstelleKundenkonto();
        Produkt produkt = erstelleProdukt("Cart-Delete-Produkt", 8, ProduktKategorie.ZUBEHOER);
        erstelleWarenkorb(kunde, produkt, 2);

        mockMvc.perform(delete("/api/warenkorb/items/{produktId}", produkt.getId())
                        .with(user(kunde.getUsername()).roles("CUSTOMER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items").isEmpty())
                .andExpect(jsonPath("$.gesamtpreis").value(0));

        mockMvc.perform(delete("/api/warenkorb/items/{produktId}", produkt.getId())
                        .with(user(kunde.getUsername()).roles("CUSTOMER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items").isEmpty());
    }

    @Test
    void warenkorbLehntMengeUeberLagerbestandAb() throws Exception {
        Benutzer kunde = erstelleKundenkonto();
        Produkt produkt = erstelleProdukt("Cart-Stock-Produkt", 2, ProduktKategorie.AUDIO);

        mockMvc.perform(post("/api/warenkorb/items")
                        .with(user(kunde.getUsername()).roles("CUSTOMER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(warenkorbRequest(produkt.getId(), 3)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fehler").value("Nicht genügend Lagerbestand für: Cart-Stock-Produkt"));
    }

    @Test
    void warenkorbLehntNichtExistierendeProduktIdAb() throws Exception {
        Benutzer kunde = erstelleKundenkonto();

        mockMvc.perform(post("/api/warenkorb/items")
                        .with(user(kunde.getUsername()).roles("CUSTOMER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(warenkorbRequest(999999, 1)))
                .andExpect(status().isNotFound());
    }

    @Test
    void warenkorbIstOhneAuthentifizierungNichtErreichbar() throws Exception {
        mockMvc.perform(get("/api/warenkorb"))
                .andExpect(result -> assertTrue(
                        result.getResponse().getStatus() == 401 || result.getResponse().getStatus() == 403));
    }

    @Test
    void warenkorbAbrufLiefertAktualisierteResponseMitHttp200() throws Exception {
        Benutzer kunde = erstelleKundenkonto();
        Produkt produkt = erstelleProdukt("Cart-Get-Produkt", 8, ProduktKategorie.ZUBEHOER);
        erstelleWarenkorb(kunde, produkt, 2);

        mockMvc.perform(get("/api/warenkorb")
                        .with(user(kunde.getUsername()).roles("CUSTOMER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].produktId").value(produkt.getId()))
                .andExpect(jsonPath("$.items[0].menge").value(2))
                .andExpect(jsonPath("$.gesamtpreis").value(20.0));
    }

    @Test
    void checkoutUndAdminStornoBuchenLagerbestandExakt() throws Exception {
        Benutzer kunde = erstelleKundenkonto();
        Produkt produkt = erstelleProdukt("Checkout-Storno-Produkt", 8, ProduktKategorie.MONITORE);
        erstelleWarenkorb(kunde, produkt, 3);

        String checkoutJson = mockMvc.perform(post("/api/bestellungen/checkout")
                        .with(user(kunde.getUsername()).roles("CUSTOMER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "empfaengerName": "Test Kunde",
                                  "strasse": "Teststraße 1",
                                  "plz": "12345",
                                  "ort": "Teststadt",
                                  "zahlungsart": "PAYPAL"
                                }
                                """))
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getContentAsString();
        int bestellungId = objectMapper.readTree(checkoutJson).get("id").asInt();

        assertEquals(5, produktRepository.findById(produkt.getId()).orElseThrow().getLagerbestand());

        mockMvc.perform(patch("/api/bestellungen/{id}/status", bestellungId)
                        .with(user("admin").roles("ADMIN"))
                        .param("status", "STORNIERT"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("STORNIERT"));

        assertEquals(8, produktRepository.findById(produkt.getId()).orElseThrow().getLagerbestand());
    }

    @Test
    void kundeDarfBestellungNichtStornieren() throws Exception {
        Benutzer kunde = erstelleKundenkonto();
        Produkt produkt = erstelleProdukt("Kunden-Storno-Produkt", 8, ProduktKategorie.AUDIO);
        Bestellung bestellung = new Bestellung();
        bestellung.setBenutzer(kunde);
        bestellung.setBestelltAm(LocalDateTime.now());
        bestellung.setStatus(BestellStatus.NEU);
        bestellung.setGesamtpreis(new BigDecimal("10.00"));
        bestellung.addPosition(new BestellPosition(bestellung, produkt, 1, new BigDecimal("10.00")));
        bestellung = bestellungRepository.save(bestellung);

        mockMvc.perform(patch("/api/bestellungen/{id}/status", bestellung.getId())
                        .with(user(kunde.getUsername()).roles("CUSTOMER"))
                        .param("status", "STORNIERT"))
                .andExpect(status().isForbidden());
    }

    @Test
    void produktSucheUndKategorieFilterungGebenNurPassendeTrefferZurueck() throws Exception {
        Produkt monitor = erstelleProdukt("Integrations-Monitor", 4, ProduktKategorie.MONITORE);
        erstelleProdukt("Integrations-Kopfhoerer", 4, ProduktKategorie.AUDIO);

        mockMvc.perform(get("/api/produkte")
                        .param("suche", "Integrations-Monitor")
                        .param("size", "100"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(1))
                .andExpect(jsonPath("$.content[0].id").value(monitor.getId()));

        mockMvc.perform(get("/api/produkte")
                        .param("suche", "Integrations-Monitor")
                        .param("kategorie", "MONITORE")
                        .param("size", "100"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(1))
                .andExpect(jsonPath("$.content[0].id").value(monitor.getId()))
                .andExpect(jsonPath("$.content[0].kategorie").value("MONITORE"));

        mockMvc.perform(get("/api/produkte")
                        .param("kategorie", "MONITORE")
                        .param("size", "100"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(1))
                .andExpect(jsonPath("$.content[0].kategorie").value("MONITORE"));
    }

    @Test
    void adminKannGueltigesPngAlsProduktbildHochladen() throws Exception {
        MockMultipartFile bild = new MockMultipartFile(
                "file", "produkt.png", MediaType.IMAGE_PNG_VALUE, erstellePng());

        String antwort = mockMvc.perform(multipart("/api/produkte/bild-upload")
                        .file(bild)
                        .with(user("admin").roles("ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.bildUrl").isString())
                .andReturn()
                .getResponse()
                .getContentAsString();

        String bildUrl = objectMapper.readTree(antwort).get("bildUrl").asText();
        assertTrue(bildUrl.matches("/uploads/images/[0-9a-f-]{36}\\.png"));
        Path gespeichertesBild = Path.of(uploadDirectory).toAbsolutePath().normalize()
                .resolve(bildUrl.substring("/uploads/images/".length())).normalize();
        uploadedTestImages.add(gespeichertesBild);
        assertTrue(Files.isRegularFile(gespeichertesBild));
        mockMvc.perform(get(bildUrl))
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith(MediaType.IMAGE_PNG));
    }

    @Test
    void bildUploadLehntTextOderExeDateiAb() throws Exception {
        MockMultipartFile datei = new MockMultipartFile(
                "file", "programm.exe", MediaType.TEXT_PLAIN_VALUE, "kein Bildinhalt".getBytes());

        mockMvc.perform(multipart("/api/produkte/bild-upload")
                        .file(datei)
                        .with(user("admin").roles("ADMIN")))
                .andExpect(status().isBadRequest());

        MockMultipartFile gefaelschterBildtyp = new MockMultipartFile(
                "file", "kein-bild.png", MediaType.IMAGE_PNG_VALUE, "kein Bildinhalt".getBytes());
        mockMvc.perform(multipart("/api/produkte/bild-upload")
                        .file(gefaelschterBildtyp)
                        .with(user("admin").roles("ADMIN")))
                .andExpect(status().isBadRequest());
    }

    @Test
    void normalerKundeDarfKeinProduktbildHochladen() throws Exception {
        MockMultipartFile bild = new MockMultipartFile(
                "file", "produkt.png", MediaType.IMAGE_PNG_VALUE, erstellePng());

        mockMvc.perform(multipart("/api/produkte/bild-upload")
                        .file(bild)
                        .with(user("kunde").roles("CUSTOMER")))
                .andExpect(status().isForbidden());
    }

    private Benutzer erstelleKundenkonto() {
        return benutzerRepository.save(new Benutzer(
                "integration-kunde", "integration-kunde@example.test", "nicht-verwendet", Rolle.CUSTOMER));
    }

    private Produkt erstelleProdukt(String name, int lagerbestand, ProduktKategorie kategorie) {
        return produktRepository.save(new Produkt(name, "Integrationstest-Produkt",
                new BigDecimal("10.00"), lagerbestand, "/images/test.png", null, null, kategorie));
    }

    private void erstelleWarenkorb(Benutzer kunde, Produkt produkt, int menge) {
        Warenkorb warenkorb = new Warenkorb(kunde);
        warenkorb.addItem(new WarenkorbItem(warenkorb, produkt, menge));
        warenkorbRepository.save(warenkorb);
    }

    private String warenkorbRequest(int produktId, int menge) {
        return "{\"produktId\":" + produktId + ",\"menge\":" + menge + "}";
    }

    private byte[] erstellePng() throws IOException {
        BufferedImage bild = new BufferedImage(1, 1, BufferedImage.TYPE_INT_RGB);
        ByteArrayOutputStream ausgabe = new ByteArrayOutputStream();
        ImageIO.write(bild, "png", ausgabe);
        return ausgabe.toByteArray();
    }
}