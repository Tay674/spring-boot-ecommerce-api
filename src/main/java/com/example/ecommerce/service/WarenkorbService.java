package com.example.ecommerce.service;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

import com.example.ecommerce.dto.WarenkorbItemRequest;
import com.example.ecommerce.dto.WarenkorbItemResponse;
import com.example.ecommerce.dto.WarenkorbResponse;
import com.example.ecommerce.model.Benutzer;
import com.example.ecommerce.model.Produkt;
import com.example.ecommerce.model.Warenkorb;
import com.example.ecommerce.model.WarenkorbItem;
import com.example.ecommerce.repository.BenutzerRepository;
import com.example.ecommerce.repository.ProduktRepository;
import com.example.ecommerce.repository.WarenkorbRepository;

import jakarta.persistence.EntityNotFoundException;
import jakarta.transaction.Transactional;


@Service
public class WarenkorbService {
	
	
	private final WarenkorbRepository warenkorbRepository;
	private final ProduktRepository produktRepository;
	private final BenutzerRepository benutzerRepository;
	
	

	
	
	public WarenkorbService(WarenkorbRepository warenkorbRepository,ProduktRepository produktRepository,BenutzerRepository benutzerRepository) {
		this.warenkorbRepository = warenkorbRepository;
		this.produktRepository= produktRepository;
		this.benutzerRepository = benutzerRepository;
	}

	
	
	public WarenkorbResponse meinWarenkorb() {
		return toResponse(holeOderErstelleWarenkorb());
	}
	
	
	@Transactional 
	public WarenkorbResponse produktHinzufuegen(WarenkorbItemRequest request) {
		Warenkorb warenkorb = holeOderErstelleWarenkorb();
		
		Produkt produkt = produktRepository.findById(request.produktId()).orElseThrow(() -> new EntityNotFoundException("Produkt nicht gefunden"));
		if (request.menge() <= 0) {
			return entfernePosition(warenkorb, request.produktId());
		}

		Optional<WarenkorbItem> vorhanden = warenkorb.getItems().stream().filter(i -> i.getProdukt().getId() == produkt.getId()).findFirst();
		if(vorhanden.isPresent()) {
			if (produkt.getLagerbestand() < request.menge()) {
				throw new IllegalArgumentException("Nicht genügend Lagerbestand für: " + produkt.getName());
			}
			vorhanden.get().setMenge(request.menge());
		}else {
			if (produkt.getLagerbestand() < request.menge()) 
				throw new IllegalArgumentException("Nicht genügend Lagerbestand für: " + produkt.getName());
			warenkorb.addItem(new WarenkorbItem(warenkorb, produkt, request.menge()));
		}
		 
		return toResponse(warenkorbRepository.save(warenkorb));
	}
	
	@Transactional
	public WarenkorbResponse itemEntfernen(int produktId) {
		Produkt produkt = produktRepository.findById(produktId)
				.orElseThrow(() -> new EntityNotFoundException("Produkt nicht gefunden"));
		return entfernePosition(holeOderErstelleWarenkorb(), produkt.getId());
	}

	private WarenkorbResponse entfernePosition(Warenkorb warenkorb, int produktId) {
		Optional<WarenkorbItem> item = warenkorb.getItems().stream()
		        .filter(i -> i.getProdukt().getId() == produktId)
		        .findFirst();
		if (item.isPresent()) {
			warenkorb.removeItem(item.get());
			warenkorbRepository.save(warenkorb);
		}
		return toResponse(warenkorb);

	}
	
	private Warenkorb holeOderErstelleWarenkorb() {
	    Benutzer benutzer = aktuellerBenutzer();
	    return warenkorbRepository.findByBenutzer(benutzer)
	            .orElseGet(() -> warenkorbRepository.save(new Warenkorb(benutzer)));
	}

	
	private Benutzer aktuellerBenutzer() {
	    String username = SecurityContextHolder.getContext().getAuthentication().getName();
	    return benutzerRepository.findByUsername(username)
	            .orElseThrow(() -> new EntityNotFoundException("Benutzer nicht gefunden"));
	}

	
	private WarenkorbResponse toResponse(Warenkorb w) {
	    List<WarenkorbItemResponse> itemResponses = w.getItems().stream()
	            .map(item -> {
	                BigDecimal einzelpreis = item.getProdukt().getPreis();
	                BigDecimal zwischensumme = einzelpreis.multiply(BigDecimal.valueOf(item.getMenge()));
	                return new WarenkorbItemResponse(
	                        item.getProdukt().getId(),
	                        item.getProdukt().getName(),
	                        einzelpreis,
	                        item.getProdukt().getAlterPreis(),
	                        item.getMenge(),
	                        zwischensumme
	                );
	            })
	            .toList();

	    BigDecimal gesamtpreis = itemResponses.stream()
	            .map(WarenkorbItemResponse::zwischensumme)
	            .reduce(BigDecimal.ZERO, BigDecimal::add);

	    return new WarenkorbResponse(w.getId(), itemResponses, gesamtpreis);
	}


}
