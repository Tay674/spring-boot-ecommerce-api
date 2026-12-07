package com.example.ecommerce.serviceTest;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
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
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import com.example.ecommerce.dto.BestellPositionRequest;
import com.example.ecommerce.dto.BestellungRequest;
import com.example.ecommerce.dto.BestellungResponse;
import com.example.ecommerce.model.Benutzer;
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
public class BestellungServiceTest {

    @Mock
    private BestellungRepository bestellungRepository;

    @Mock
    private ProduktRepository produktRepository;

    @Mock
    private BenutzerRepository benutzerRepository;
    
    @Mock 
    private WarenkorbRepository warenkorbRepository;

    @InjectMocks
    private BestellungService bestellungService;

    private Benutzer testKunde;

    @BeforeEach
    void setupSecurity() {
        testKunde = new Benutzer("kunde1", "kunde1@shop.de", "geheim123", Rolle.CUSTOMER);
        SecurityContextHolder.getContext().setAuthentication(
            new UsernamePasswordAuthenticationToken("kunde1", "geheim123")
        );
        lenient().when(benutzerRepository.findByUsername("kunde1"))
            .thenReturn(Optional.of(testKunde));
    }

    @Test
    void bestellungAufgeben_sollGesamtpreisBerechnenUndBestandReduzieren() {
        Produkt tastatur = new Produkt("Keyboard", "Mechanisch", new BigDecimal("100.00"), 10,"Test-Url",new BigDecimal("120.00"));
        tastatur.setId(1);

        when(produktRepository.findById(1)).thenReturn(Optional.of(tastatur));
        when(bestellungRepository.save(any(Bestellung.class))).thenAnswer(inv -> inv.getArgument(0));

        BestellungRequest request = new BestellungRequest(List.of(new BestellPositionRequest(1, 2)));
        BestellungResponse response = bestellungService.bestellungAufgeben(request);

        assertEquals(new BigDecimal("200.00"), response.gesamtpreis());
        assertEquals(8, tastatur.getLagerbestand());
        verify(bestellungRepository).save(any(Bestellung.class));
    }

    @Test
    void bestellungAufgeben_sollExceptionWerfen_wennLagerbestandZuNiedrigIst() {
        Produkt hub = new Produkt("USB-C Hub", "7-in-1", new BigDecimal("35.00"), 1,"Test-Url",new BigDecimal("40.00"));
        hub.setId(2);

        when(produktRepository.findById(2)).thenReturn(Optional.of(hub));

        BestellungRequest request = new BestellungRequest(List.of(new BestellPositionRequest(2, 3)));

        assertThrows(IllegalArgumentException.class, () -> bestellungService.bestellungAufgeben(request));
        assertEquals(1, hub.getLagerbestand());
        verify(bestellungRepository, never()).save(any());
    }

    @Test
    void checkout_sollGutscheinRabattRundenUndGespeichertenGesamtpreisAktualisieren() {
        Produkt produkt = new Produkt("Artikel", "Beschreibung", new BigDecimal("10.05"), 5, "Test-Url", new BigDecimal("12.00"));
        produkt.setId(1);
        Warenkorb warenkorb = new Warenkorb(testKunde);
        warenkorb.addItem(new WarenkorbItem(warenkorb, produkt, 1));
        Bestellung[] gespeicherteBestellung = new Bestellung[1];

        when(warenkorbRepository.findByBenutzer(testKunde)).thenReturn(Optional.of(warenkorb));
        when(produktRepository.findById(1)).thenReturn(Optional.of(produkt));
        when(bestellungRepository.save(any(Bestellung.class))).thenAnswer(invocation -> {
            gespeicherteBestellung[0] = invocation.getArgument(0);
            gespeicherteBestellung[0].setId(42);
            return gespeicherteBestellung[0];
        });
        when(bestellungRepository.findById(42)).thenAnswer(invocation -> Optional.of(gespeicherteBestellung[0]));

        BestellungResponse response = bestellungService.checkout("SAVE10");

        assertEquals(new BigDecimal("9.04"), response.gesamtpreis());
        assertEquals(new BigDecimal("9.04"), gespeicherteBestellung[0].getGesamtpreis());
        verify(bestellungRepository, times(2)).save(gespeicherteBestellung[0]);
    }

    @Test
    void checkout_sollStudentenrabattAnwenden() {
        Produkt produkt = new Produkt("Artikel", "Beschreibung", new BigDecimal("100.00"), 5, "Test-Url", new BigDecimal("120.00"));
        produkt.setId(1);
        Warenkorb warenkorb = new Warenkorb(testKunde);
        warenkorb.addItem(new WarenkorbItem(warenkorb, produkt, 1));
        Bestellung[] gespeicherteBestellung = new Bestellung[1];

        when(warenkorbRepository.findByBenutzer(testKunde)).thenReturn(Optional.of(warenkorb));
        when(produktRepository.findById(1)).thenReturn(Optional.of(produkt));
        when(bestellungRepository.save(any(Bestellung.class))).thenAnswer(invocation -> {
            gespeicherteBestellung[0] = invocation.getArgument(0);
            gespeicherteBestellung[0].setId(42);
            return gespeicherteBestellung[0];
        });
        when(bestellungRepository.findById(42)).thenAnswer(invocation -> Optional.of(gespeicherteBestellung[0]));

        BestellungResponse response = bestellungService.checkout("STUDENT20");

        assertEquals(new BigDecimal("80.00"), response.gesamtpreis());
        assertEquals(new BigDecimal("80.00"), gespeicherteBestellung[0].getGesamtpreis());
        verify(bestellungRepository, times(2)).save(gespeicherteBestellung[0]);
    }

    @Test
    void checkout_sollKombiniertenOderUnbekanntenGutscheinAblehnen() {
        String meldung = "Ungültiger oder kombinierter Gutscheincode nicht erlaubt";

        assertEquals(meldung, assertThrows(IllegalArgumentException.class,
                () -> bestellungService.checkout("SAVE10,STUDENT20")).getMessage());
        assertEquals(meldung, assertThrows(IllegalArgumentException.class,
                () -> bestellungService.checkout("SAVE10 STUDENT20")).getMessage());
        assertEquals(meldung, assertThrows(IllegalArgumentException.class,
                () -> bestellungService.checkout("UNKNOWN")).getMessage());
        verify(bestellungRepository, never()).save(any());
    }
}
