package com.example.ecommerce.serviceTest;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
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
}
