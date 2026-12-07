package com.example.ecommerce.service;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;

import com.example.ecommerce.dto.ProduktRequest;
import com.example.ecommerce.dto.ProduktResponse;
import com.example.ecommerce.model.Produkt;
import com.example.ecommerce.repository.ProduktRepository;

import jakarta.persistence.EntityNotFoundException;

@Service
public class ProduktService {

	private ProduktRepository produktRepository;

	public ProduktService(ProduktRepository produktRepository) {
		this.produktRepository = produktRepository;
	}

	public Page<ProduktResponse> alleProdukte(String suche, Pageable pageable) {
		if (suche != null && !suche.isBlank()) {
			return produktRepository.findByNameContainingIgnoreCase(suche.trim(), pageable).map(this::toResponse);
		}
		return produktRepository.findAll(pageable).map(this::toResponse);

	}

	public ProduktResponse neuesProdukt(ProduktRequest request) {
		Produkt produkt = new Produkt(request.name(), request.beschreibung(), request.preis(), request.lagerbestand(),
				request.bildUrl(),request.alterPreis());
		if (request.alterPreis() != null && request.alterPreis().compareTo(request.preis()) <= 0)
			throw new IllegalArgumentException("Der alte Preis muss höher als der Angebotspreis sein");
		return toResponse(produktRepository.save(produkt));
	}

	public ProduktResponse updateProdukt(int id, ProduktRequest request) {
		Produkt produkt = produktRepository.findById(id)
				.orElseThrow(() -> new EntityNotFoundException("Produkt mit ID " + id + " nicht gefunden"));
		if (request.alterPreis() != null && request.alterPreis().compareTo(request.preis()) <= 0)
			throw new IllegalArgumentException("Der alte Preis muss höher als der Angebotspreis sein");

		produkt.setName(request.name());
		produkt.setBeschreibung(request.beschreibung());
		produkt.setPreis(request.preis());
		produkt.setLagerbestand(request.lagerbestand());
		produkt.setBildUrl(request.bildUrl());
		produkt.setAlterPreis(request.alterPreis());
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
				p.getAlterPreis());
	}

	public ProduktResponse produktNachId(int id) {
		return produktRepository.findById(id)
				.map(this::toResponse)
				.orElseThrow(() -> new EntityNotFoundException("Produkt mit ID " + id + " nicht gefunden"));
	}

}
