package com.example.ecommerce.serviceTest;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;

import com.example.ecommerce.dto.ProduktRequest;
import com.example.ecommerce.model.Produkt;
import com.example.ecommerce.model.ProduktKategorie;
import com.example.ecommerce.repository.ProduktRepository;
import com.example.ecommerce.service.ProduktService;

@ExtendWith(MockitoExtension.class)
class ProduktServiceTest {

	@Mock
	private ProduktRepository produktRepository;

	@InjectMocks
	private ProduktService produktService;

	@Test
	void setzeAbgelaufeneAngeboteZurueck_stelltAltenPreisWiederHer() {
		Produkt produkt = new Produkt("Tastatur", "Mechanisch", new BigDecimal("80.00"), 5,
				"/images/keyboard.png", new BigDecimal("100.00"),
				LocalDateTime.now().minusMinutes(1));
		when(produktRepository.findBySaleBisBeforeAndAlterPreisIsNotNull(any(LocalDateTime.class)))
				.thenReturn(List.of(produkt));

		produktService.setzeAbgelaufeneAngeboteZurueck();

		assertEquals(0, produkt.getPreis().compareTo(new BigDecimal("100.00")));
		assertNull(produkt.getAlterPreis());
		assertNull(produkt.getSaleBis());
		verify(produktRepository).saveAll(List.of(produkt));
	}

	@Test
	void alleProdukte_stelltAbgelaufenesAngebotSofortZurueck() {
		Produkt produkt = new Produkt("Tastatur", "Mechanisch", new BigDecimal("80.00"), 5,
				"/images/keyboard.png", new BigDecimal("100.00"),
				LocalDateTime.now().minusMinutes(1));
		when(produktRepository.findBySaleBisBeforeAndAlterPreisIsNotNull(any(LocalDateTime.class)))
				.thenReturn(List.of(produkt));
		when(produktRepository.findAll(any(Pageable.class)))
				.thenReturn(new PageImpl<>(List.of(produkt)));

		var produkte = produktService.alleProdukte(null, PageRequest.of(0, 10));

		assertEquals(0, produkte.getContent().get(0).preis().compareTo(new BigDecimal("100.00")));
		assertNull(produkte.getContent().get(0).alterPreis());
		assertNull(produkte.getContent().get(0).saleBis());
	}

	@Test
	void updateProdukt_erlaubtRuecksetzenAufAltenPreisMitNullAlsStreichpreis() {
		Produkt produkt = new Produkt("Tastatur", "Mechanisch", new BigDecimal("80.00"), 5,
				"/images/keyboard.png", new BigDecimal("100.00"));
		when(produktRepository.findById(1)).thenReturn(Optional.of(produkt));
		when(produktRepository.save(any(Produkt.class))).thenAnswer(invocation -> invocation.getArgument(0));
		ProduktRequest request = new ProduktRequest("Tastatur", "Mechanisch", new BigDecimal("100.00"), 5,
				"/images/keyboard.png", null, null);

		produktService.updateProdukt(1, request);

		assertEquals(0, produkt.getPreis().compareTo(new BigDecimal("100.00")));
		assertNull(produkt.getAlterPreis());
		assertNull(produkt.getSaleBis());
	}

	@Test
	void neuesProdukt_speichertUndLiefertKategorie() {
		when(produktRepository.save(any(Produkt.class))).thenAnswer(invocation -> invocation.getArgument(0));
		ProduktRequest request = new ProduktRequest("Monitor", "4K Monitor", new BigDecimal("299.00"), 4,
				"/images/monitor.png", null, null, ProduktKategorie.MONITORE);

		var response = produktService.neuesProdukt(request);

		assertEquals(ProduktKategorie.MONITORE, response.kategorie());
	}

	@Test
	void alleProdukte_filtertNachKategorie() {
		Produkt monitor = new Produkt("Monitor Test", "Display", new BigDecimal("200.00"), 2,
				"/images/monitor.png", null, null, ProduktKategorie.MONITORE);
		when(produktRepository.findeNachKategorie(eq(ProduktKategorie.MONITORE), eq(false), any(Pageable.class)))
				.thenReturn(new PageImpl<>(List.of(monitor)));

		var produkte = produktService.alleProdukte(null, ProduktKategorie.MONITORE, PageRequest.of(0, 10));

		assertEquals(1, produkte.getTotalElements());
		assertEquals(ProduktKategorie.MONITORE, produkte.getContent().get(0).kategorie());
	}

	@Test
	void alleProdukte_kombiniertSucheUndKategorie() {
		Produkt monitor = new Produkt("Studio Monitor", "Display", new BigDecimal("200.00"), 2,
				"/images/monitor.png", null, null, ProduktKategorie.MONITORE);
		when(produktRepository.sucheNachNameUndKategorie(
				eq("Studio"), eq(ProduktKategorie.MONITORE), eq(false), any(Pageable.class)))
				.thenReturn(new PageImpl<>(List.of(monitor)));

		var produkte = produktService.alleProdukte(" Studio ", ProduktKategorie.MONITORE, PageRequest.of(0, 10));

		assertEquals(1, produkte.getTotalElements());
		assertEquals("Studio Monitor", produkte.getContent().get(0).name());
		assertEquals(ProduktKategorie.MONITORE, produkte.getContent().get(0).kategorie());
	}
}
