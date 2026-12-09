package com.example.ecommerce.serviceTest;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.util.Optional;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;

import com.example.ecommerce.dto.WarenkorbItemRequest;
import com.example.ecommerce.model.Benutzer;
import com.example.ecommerce.model.Produkt;
import com.example.ecommerce.model.Rolle;
import com.example.ecommerce.model.Warenkorb;
import com.example.ecommerce.model.WarenkorbItem;
import com.example.ecommerce.repository.BenutzerRepository;
import com.example.ecommerce.repository.ProduktRepository;
import com.example.ecommerce.repository.WarenkorbRepository;
import com.example.ecommerce.service.WarenkorbService;

@ExtendWith(MockitoExtension.class)
class WarenkorbServiceTest {

    @Mock
    private WarenkorbRepository warenkorbRepository;

    @Mock
    private ProduktRepository produktRepository;

    @Mock
    private BenutzerRepository benutzerRepository;

    @Mock
    private SecurityContext securityContext;

    @Mock
    private Authentication authentication;

    @InjectMocks
    private WarenkorbService warenkorbService;

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void produktHinzufuegen_fuegtArtikelZumWarenkorbHinzu() {
        Warenkorb warenkorb = vorbereiteWarenkorb(0);
        when(produktRepository.findById(100)).thenReturn(Optional.of(testProdukt));

        var response = warenkorbService.produktHinzufuegen(new WarenkorbItemRequest(100, 2));

        assertEquals(1, warenkorb.getItems().size());
        assertEquals(2, response.items().get(0).menge());
    }

    @Test
    void produktHinzufuegen_ueberschreibtDieMengeStattSieAufzuaddieren() {
        Warenkorb warenkorb = vorbereiteWarenkorb(2);
        when(produktRepository.findById(100)).thenReturn(Optional.of(testProdukt));

        var response = warenkorbService.produktHinzufuegen(new WarenkorbItemRequest(100, 3));

        assertEquals(3, warenkorb.getItems().get(0).getMenge());
        assertEquals(3, response.items().get(0).menge());
    }

    @Test
    void produktHinzufuegen_erhoehtMengeAufAngefordertenWert() {
        Warenkorb warenkorb = vorbereiteWarenkorb(2);
        when(produktRepository.findById(100)).thenReturn(Optional.of(testProdukt));

        var response = warenkorbService.produktHinzufuegen(new WarenkorbItemRequest(100, 4));

        assertEquals(4, response.items().get(0).menge());
    }

    @Test
    void produktHinzufuegen_verringertMengeAufAngefordertenWert() {
        Warenkorb warenkorb = vorbereiteWarenkorb(4);
        when(produktRepository.findById(100)).thenReturn(Optional.of(testProdukt));

        var response = warenkorbService.produktHinzufuegen(new WarenkorbItemRequest(100, 2));

        assertEquals(2, response.items().get(0).menge());
    }

    @Test
    void produktHinzufuegen_mitMengeNullEntferntPosition() {
        Warenkorb warenkorb = vorbereiteWarenkorb(2);
        when(produktRepository.findById(100)).thenReturn(Optional.of(testProdukt));

        var response = warenkorbService.produktHinzufuegen(new WarenkorbItemRequest(100, 0));

        assertEquals(0, warenkorb.getItems().size());
        assertEquals(0, response.items().size());
        assertEquals(BigDecimal.ZERO, response.gesamtpreis());
    }

    @Test
    void produktHinzufuegen_mitNegativerMengeEntferntPosition() {
        Warenkorb warenkorb = vorbereiteWarenkorb(2);
        when(produktRepository.findById(100)).thenReturn(Optional.of(testProdukt));

        var response = warenkorbService.produktHinzufuegen(new WarenkorbItemRequest(100, -1));

        assertEquals(0, warenkorb.getItems().size());
        assertEquals(0, response.items().size());
    }

    @Test
    void itemEntfernen_loeschtPositionUndBerechnetWarenkorbNeu() {
        Warenkorb warenkorb = vorbereiteWarenkorb(2);
        when(produktRepository.findById(100)).thenReturn(Optional.of(testProdukt));

        var response = warenkorbService.itemEntfernen(100);

        assertEquals(0, warenkorb.getItems().size());
        assertEquals(0, response.items().size());
        assertEquals(BigDecimal.ZERO, response.gesamtpreis());
    }

    @Test
    void itemEntfernen_istIdempotentBeiBereitsEntfernterPosition() {
        vorbereiteWarenkorb(0);
        when(produktRepository.findById(100)).thenReturn(Optional.of(testProdukt));

        var response = warenkorbService.itemEntfernen(100);

        assertEquals(0, response.items().size());
        assertEquals(BigDecimal.ZERO, response.gesamtpreis());
    }

    @Test
    void produktHinzufuegen_lehntMengeUeberLagerbestandAb() {
        vorbereiteWarenkorb(1);
        when(produktRepository.findById(100)).thenReturn(Optional.of(testProdukt));

        assertThrows(IllegalArgumentException.class,
                () -> warenkorbService.produktHinzufuegen(new WarenkorbItemRequest(100, 11)));
    }

    @Test
    void produktHinzufuegen_lehntNichtExistierendeProduktIdAb() {
        vorbereiteWarenkorb(0);

        assertThrows(jakarta.persistence.EntityNotFoundException.class,
                () -> warenkorbService.produktHinzufuegen(new WarenkorbItemRequest(999, 1)));
    }

    @Test
    void itemEntfernen_lehntNichtExistierendeProduktIdAb() {
        assertThrows(jakarta.persistence.EntityNotFoundException.class,
                () -> warenkorbService.itemEntfernen(999));
    }

    private Benutzer testBenutzer;
    private Produkt testProdukt;

    private Warenkorb vorbereiteWarenkorb(int anfangsmenge) {
        testBenutzer = new Benutzer("kunde1", "kunde1@test.de", "geheim", Rolle.CUSTOMER);
        testBenutzer.setId(1);
        testProdukt = new Produkt("Maus", "Funkmaus", new BigDecimal("25.00"), 10, null, null);
        testProdukt.setId(100);
        Warenkorb warenkorb = new Warenkorb(testBenutzer);
        if (anfangsmenge > 0) {
            warenkorb.addItem(new WarenkorbItem(warenkorb, testProdukt, anfangsmenge));
        }
        when(securityContext.getAuthentication()).thenReturn(authentication);
        when(authentication.getName()).thenReturn("kunde1");
        SecurityContextHolder.setContext(securityContext);
        when(benutzerRepository.findByUsername("kunde1")).thenReturn(Optional.of(testBenutzer));
        when(warenkorbRepository.findByBenutzer(testBenutzer)).thenReturn(Optional.of(warenkorb));
        lenient().when(warenkorbRepository.save(any(Warenkorb.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
        return warenkorb;
    }
}
