package com.example.ecommerce.serviceTest;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.server.ResponseStatusException;

import com.example.ecommerce.dto.BestellPositionRequest;
import com.example.ecommerce.dto.BestellungRequest;
import com.example.ecommerce.dto.BestellungResponse;
import com.example.ecommerce.dto.CheckoutRequest;
import com.example.ecommerce.model.Benutzer;
import com.example.ecommerce.model.BestellPosition;
import com.example.ecommerce.model.BestellStatus;
import com.example.ecommerce.model.Bestellung;
import com.example.ecommerce.model.Produkt;
import com.example.ecommerce.model.Rolle;
import com.example.ecommerce.model.Warenkorb;
import com.example.ecommerce.model.WarenkorbItem;
import com.example.ecommerce.repository.BenutzerRepository;
import com.example.ecommerce.repository.BestellungRepository;
import com.example.ecommerce.repository.ProduktRepository;
import com.example.ecommerce.repository.WarenkorbRepository;
import com.example.ecommerce.service.BestellungService;

@ExtendWith(MockitoExtension.class)
class BestellungServiceTest {

    @Mock
    private BestellungRepository bestellungRepository;

    @Mock
    private ProduktRepository produktRepository;

    @Mock
    private BenutzerRepository benutzerRepository;

    @Mock
    private WarenkorbRepository warenkorbRepository;

    @Mock
    private SecurityContext securityContext;

    @Mock
    private Authentication authentication;

    @InjectMocks
    private BestellungService bestellungService;

    private Benutzer testBenutzer;
    private Produkt testProdukt;

    @BeforeEach
    void setUp() {
        testBenutzer = new Benutzer("kunde1", "kunde1@test.de", "geheim", Rolle.CUSTOMER);
        testBenutzer.setId(1);

        testProdukt = new Produkt("Wireless Maus", "Funkmaus", new BigDecimal("50.00"), 10, "/images/maus.png", null);
        testProdukt.setId(100);
    }

    private void mockEingeloggtenBenutzer() {
        when(securityContext.getAuthentication()).thenReturn(authentication);
        when(authentication.getName()).thenReturn("kunde1");
        SecurityContextHolder.setContext(securityContext);
        when(benutzerRepository.findByUsername("kunde1")).thenReturn(Optional.of(testBenutzer));
    }

    private CheckoutRequest demoCheckout(String gutschein) {
        return new CheckoutRequest(
                "Max Mustermann",
                "Musterstraße 12",
                "45657",
                "Recklinghausen",
                "PAYPAL",
                gutschein
        );
    }

    @Test
    void bestellungAufgeben_berechnetGesamtpreisUndReduziertLagerbestand() {
        mockEingeloggtenBenutzer();
        when(produktRepository.findById(100)).thenReturn(Optional.of(testProdukt));
        when(bestellungRepository.save(any(Bestellung.class))).thenAnswer(inv -> inv.getArgument(0));

        BestellungRequest request = new BestellungRequest(List.of(new BestellPositionRequest(100, 3)));
        BestellungResponse response = bestellungService.bestellungAufgeben(request);

        assertEquals(new BigDecimal("150.00"), response.gesamtpreis());
        assertEquals(7, testProdukt.getLagerbestand());
        assertEquals(BestellStatus.NEU, response.status());
    }

    @Test
    void bestellungAufgeben_wirftFehlerBeiZuGeringemLagerbestand() {
        mockEingeloggtenBenutzer();
        when(produktRepository.findById(100)).thenReturn(Optional.of(testProdukt));

        BestellungRequest request = new BestellungRequest(List.of(new BestellPositionRequest(100, 15)));

        assertThrows(IllegalArgumentException.class, () -> bestellungService.bestellungAufgeben(request));
        assertEquals(10, testProdukt.getLagerbestand());
    }

    @Test
    void checkout_speichertAdresseZahlungsartUndBerechnetSave10Rabatt() {
        mockEingeloggtenBenutzer();
        Warenkorb warenkorb = new Warenkorb(testBenutzer);
        warenkorb.addItem(new WarenkorbItem(warenkorb, testProdukt, 2));

        when(warenkorbRepository.findByBenutzer(testBenutzer)).thenReturn(Optional.of(warenkorb));
        when(produktRepository.findById(100)).thenReturn(Optional.of(testProdukt));
        when(bestellungRepository.save(any(Bestellung.class))).thenAnswer(inv -> inv.getArgument(0));

        BestellungResponse response = bestellungService.checkout(demoCheckout("SAVE10"));

        assertEquals(new BigDecimal("90.00"), response.gesamtpreis());
        assertEquals("Max Mustermann", response.empfaengerName());
        assertEquals("Recklinghausen", response.ort());
        assertEquals("PAYPAL", response.zahlungsart());
        assertEquals("SAVE10", response.gutschein());
        assertEquals(8, testProdukt.getLagerbestand());
        assertEquals(0, warenkorb.getItems().size());
    }

    @Test
    void checkout_berechnetStudent20RabattMitRundung() {
        mockEingeloggtenBenutzer();
        testProdukt.setPreis(new BigDecimal("19.99"));
        Warenkorb warenkorb = new Warenkorb(testBenutzer);
        warenkorb.addItem(new WarenkorbItem(warenkorb, testProdukt, 1));

        when(warenkorbRepository.findByBenutzer(testBenutzer)).thenReturn(Optional.of(warenkorb));
        when(produktRepository.findById(100)).thenReturn(Optional.of(testProdukt));
        when(bestellungRepository.save(any(Bestellung.class))).thenAnswer(inv -> inv.getArgument(0));

        BestellungResponse response = bestellungService.checkout(demoCheckout("STUDENT20"));

        assertEquals(new BigDecimal("15.99"), response.gesamtpreis());
    }

    @Test
    void checkout_lehntGutscheinBeiAusschliesslichenSaleArtikelnAb() {
        mockEingeloggtenBenutzer();
        testProdukt.setAlterPreis(new BigDecimal("60.00"));
        Warenkorb warenkorb = new Warenkorb(testBenutzer);
        warenkorb.addItem(new WarenkorbItem(warenkorb, testProdukt, 1));
        when(warenkorbRepository.findByBenutzer(testBenutzer)).thenReturn(Optional.of(warenkorb));

        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> bestellungService.checkout(demoCheckout("SAVE10")));

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
        assertEquals("Gutscheine können nicht auf bereits reduzierte SALE-Artikel angewendet werden.",
                exception.getReason());
    }

    @Test
    void checkout_berechnetGutscheinNurAufRegulaereArtikelImGemischtenWarenkorb() {
        mockEingeloggtenBenutzer();
        Produkt saleProdukt = new Produkt("Sale Tastatur", "Reduziert",
                new BigDecimal("50.00"), 10, "/images/keyboard.png", new BigDecimal("70.00"));
        saleProdukt.setId(101);
        Warenkorb warenkorb = new Warenkorb(testBenutzer);
        warenkorb.addItem(new WarenkorbItem(warenkorb, testProdukt, 1));
        warenkorb.addItem(new WarenkorbItem(warenkorb, saleProdukt, 1));

        when(warenkorbRepository.findByBenutzer(testBenutzer)).thenReturn(Optional.of(warenkorb));
        when(produktRepository.findById(100)).thenReturn(Optional.of(testProdukt));
        when(produktRepository.findById(101)).thenReturn(Optional.of(saleProdukt));
        when(bestellungRepository.save(any(Bestellung.class))).thenAnswer(inv -> inv.getArgument(0));

        BestellungResponse response = bestellungService.checkout(demoCheckout("SAVE10"));

        assertEquals(new BigDecimal("95.00"), response.gesamtpreis());
        assertEquals("SAVE10", response.gutschein());
    }

  @Test
    void checkout_lehntKombinierteOderUngueltigeGutscheineAb() {
        assertThrows(IllegalArgumentException.class,
                () -> bestellungService.checkout(demoCheckout("SAVE10,STUDENT20")));
    }

    @Test
    void statusAendern_stornierungBuchtLagerbestandZurueckUndVerhindertDoppelStorno() {
        Bestellung bestellung = new Bestellung();
        bestellung.setBenutzer(testBenutzer);
        bestellung.setId(55);
        bestellung.addPosition(new BestellPosition(bestellung, testProdukt, 4, new BigDecimal("50.00")));
        testProdukt.setLagerbestand(6);

        when(bestellungRepository.findById(55)).thenReturn(Optional.of(bestellung));
        when(bestellungRepository.save(any(Bestellung.class))).thenAnswer(inv -> inv.getArgument(0));

        BestellungResponse storniert = bestellungService.statusAendern(55, BestellStatus.STORNIERT);

        assertEquals(BestellStatus.STORNIERT, storniert.status());
        assertEquals(10, testProdukt.getLagerbestand());

        assertThrows(IllegalArgumentException.class,
                () -> bestellungService.statusAendern(55, BestellStatus.STORNIERT));
    }
}