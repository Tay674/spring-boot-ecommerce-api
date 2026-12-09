package com.example.ecommerce.service;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.ecommerce.dto.ProduktRequest;
import com.example.ecommerce.dto.ProduktResponse;
import com.example.ecommerce.model.Produkt;
import com.example.ecommerce.model.ProduktKategorie;
import com.example.ecommerce.repository.ProduktRepository;

import jakarta.persistence.EntityNotFoundException;

@Service
public class ProduktService {

	private final ProduktRepository produktRepository;

	public ProduktService(ProduktRepository produktRepository) {
		this.produktRepository = produktRepository;
	}

	@Transactional
	public Page<ProduktResponse> alleProdukte(String suche, Pageable pageable) {
		return alleProdukte(suche, null, pageable);
	}

	@Transactional
	public Page<ProduktResponse> alleProdukte(String suche, ProduktKategorie kategorie, Pageable pageable) {
		ruecksetzeAbgelaufeneSales(LocalDateTime.now());
		boolean hatSuche = suche != null && !suche.isBlank();
		if (kategorie != null) {
			boolean inklusiveOhneKategorie = kategorie == ProduktKategorie.SONSTIGES;
			if (hatSuche) {
				return produktRepository.sucheNachNameUndKategorie(
						suche.trim(), kategorie, inklusiveOhneKategorie, pageable).map(this::toResponse);
			}
			return produktRepository.findeNachKategorie(kategorie, inklusiveOhneKategorie, pageable)
					.map(this::toResponse);
		}
		if (hatSuche) {
			return produktRepository.findByNameContainingIgnoreCase(suche.trim(), pageable).map(this::toResponse);
		}
		return produktRepository.findAll(pageable).map(this::toResponse);

	}

	@Scheduled(fixedRate = 60_000)
	@Transactional
	public void setzeAbgelaufeneAngeboteZurueck() {
		ruecksetzeAbgelaufeneSales(LocalDateTime.now());
	}

	public ProduktResponse neuesProdukt(ProduktRequest request) {
		BigDecimal alterPreis = validiereUndNormalisiereAlterPreis(request);
		Produkt produkt = new Produkt(request.name(), request.beschreibung(), request.preis(), request.lagerbestand(),
				request.bildUrl(), alterPreis, alterPreis == null ? null : request.saleBis(), request.kategorie());
		return toResponse(produktRepository.save(produkt));
	}

	@Transactional
	public ProduktResponse updateProdukt(int id, ProduktRequest request) {
		Produkt produkt = produktRepository.findById(id)
				.orElseThrow(() -> new EntityNotFoundException("Produkt mit ID " + id + " nicht gefunden"));
		BigDecimal alterPreis = validiereUndNormalisiereAlterPreis(request);

		produkt.setName(request.name());
		produkt.setBeschreibung(request.beschreibung());
		produkt.setPreis(request.preis());
		produkt.setLagerbestand(request.lagerbestand());
		produkt.setBildUrl(request.bildUrl());
		produkt.setKategorie(request.kategorie());
		produkt.setAlterPreis(alterPreis);
		produkt.setSaleBis(alterPreis == null ? null : request.saleBis());
		return toResponse(produktRepository.save(produkt));
	}

	public void deleteProdukt(int id) {
		if (!produktRepository.existsById(id))
			throw new EntityNotFoundException("Produkt mit ID " + id + " nicht gefunden");

		produktRepository.deleteById(id);

	}

	private ProduktResponse toResponse(Produkt p) {
		return new ProduktResponse(
				p.getId(),
				p.getName(),
				p.getBeschreibung(),
				p.getPreis(),
				p.getLagerbestand(),
				p.getBildUrl(),
				p.getAlterPreis(),
				p.getSaleBis(),
				p.getKategorie());
	}

	@Transactional
	public ProduktResponse produktNachId(int id) {
		ruecksetzeAbgelaufeneSales(LocalDateTime.now());
		return produktRepository.findById(id)
				.map(this::toResponse)
				.orElseThrow(() -> new EntityNotFoundException("Produkt mit ID " + id + " nicht gefunden"));
	}

	private BigDecimal validiereUndNormalisiereAlterPreis(ProduktRequest request) {
		BigDecimal alterPreis = request.alterPreis();
		if (alterPreis == null) {
			if (request.saleBis() != null) {
				throw new IllegalArgumentException("Ein SALE-Enddatum erfordert einen Streichpreis");
			}
			return null;
		}

		int vergleich = alterPreis.compareTo(request.preis());
		if (vergleich < 0) {
			throw new IllegalArgumentException("Der alte Preis muss mindestens dem Angebotspreis entsprechen");
		}
		if (vergleich == 0) {
			if (request.saleBis() != null) {
				throw new IllegalArgumentException("Ein SALE-Enddatum erfordert einen aktiven Angebotspreis");
			}
			return null;
		}
		return alterPreis;
	}

	private void ruecksetzeAbgelaufeneSales(LocalDateTime zeitpunkt) {
		List<Produkt> abgelaufeneProdukte = produktRepository
				.findBySaleBisBeforeAndAlterPreisIsNotNull(zeitpunkt);
		for (Produkt produkt : abgelaufeneProdukte) {
			produkt.setPreis(produkt.getAlterPreis());
			produkt.setAlterPreis(null);
			produkt.setSaleBis(null);
		}
		if (!abgelaufeneProdukte.isEmpty()) {
			produktRepository.saveAll(abgelaufeneProdukte);
		}
	}

}
