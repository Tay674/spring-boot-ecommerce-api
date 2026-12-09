package com.example.ecommerce.serviceTest;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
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
    void produktHinzufuegen_setztDieAngeforderteMengeStattSieAufzuaddieren() {
        Benutzer benutzer = new Benutzer("kunde1", "kunde1@test.de", "geheim", Rolle.CUSTOMER);
        benutzer.setId(1);
        Produkt produkt = new Produkt("Maus", "Funkmaus", new BigDecimal("25.00"), 10, null, null);
        produkt.setId(100);
        Warenkorb warenkorb = new Warenkorb(benutzer);
        warenkorb.addItem(new WarenkorbItem(warenkorb, produkt, 2));

        when(securityContext.getAuthentication()).thenReturn(authentication);
        when(authentication.getName()).thenReturn("kunde1");
        SecurityContextHolder.setContext(securityContext);
        when(benutzerRepository.findByUsername("kunde1")).thenReturn(Optional.of(benutzer));
        when(warenkorbRepository.findByBenutzer(benutzer)).thenReturn(Optional.of(warenkorb));
        when(produktRepository.findById(100)).thenReturn(Optional.of(produkt));
        when(warenkorbRepository.save(any(Warenkorb.class))).thenAnswer(invocation -> invocation.getArgument(0));

        var response = warenkorbService.produktHinzufuegen(new WarenkorbItemRequest(100, 3));

        assertEquals(3, warenkorb.getItems().get(0).getMenge());
        assertEquals(3, response.items().get(0).menge());
    }
}
