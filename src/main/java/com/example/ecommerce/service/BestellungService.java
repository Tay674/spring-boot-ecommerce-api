package com.example.ecommerce.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.List;

import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

import com.example.ecommerce.dto.BestellPositionRequest;
import com.example.ecommerce.dto.BestellPositionResponse;
import com.example.ecommerce.dto.BestellungRequest;
import com.example.ecommerce.dto.BestellungResponse;
import com.example.ecommerce.model.Benutzer;
import com.example.ecommerce.model.BestellPosition;
import com.example.ecommerce.model.BestellStatus;
import com.example.ecommerce.model.Bestellung;
import com.example.ecommerce.model.Produkt;
import com.example.ecommerce.model.Warenkorb;
import com.example.ecommerce.repository.BenutzerRepository;
import com.example.ecommerce.repository.BestellungRepository;
import com.example.ecommerce.repository.ProduktRepository;
import com.example.ecommerce.repository.WarenkorbRepository;

import jakarta.persistence.EntityNotFoundException;
import jakarta.transaction.Transactional;

@Service
public class BestellungService {

	private final BestellungRepository bestellungRepository;
	private final ProduktRepository produktRepository;
	private final BenutzerRepository benutzerRepository;
	private final WarenkorbRepository warenkorbRepository;
	
	public BestellungService(BestellungRepository bestellungRepository,ProduktRepository produktRepository,BenutzerRepository benutzerRepository,WarenkorbRepository warenkorbRepository) {
		this.bestellungRepository = bestellungRepository;
		this.produktRepository = produktRepository;
		this.benutzerRepository =  benutzerRepository;
		this.warenkorbRepository = warenkorbRepository;
	}
	


	
	
	@Transactional 
	public BestellungResponse bestellungAufgeben(BestellungRequest request) {
		Bestellung bestellung = new Bestellung();
		Benutzer benutzer = aktuellerBenutzer();
		bestellung.setBenutzer(benutzer);
		bestellung.setBestelltAm( LocalDateTime.now());
		bestellung.setStatus(BestellStatus.NEU);
		
		BigDecimal gesamtpreis = BigDecimal.ZERO;
		
		for(BestellPositionRequest posReq: request.positionen()) {
			Produkt produkt = produktRepository.findById(posReq.produktId()).orElseThrow(()->new EntityNotFoundException("Produkt nicht gefunden"));
			if(produkt.getLagerbestand()< posReq.menge()) {
				throw new IllegalArgumentException("Nicht genügend Lagerbestand für: " + produkt.getName());
			}
			produkt.setLagerbestand(produkt.getLagerbestand()-posReq.menge());
			produktRepository.save(produkt);
			
			BestellPosition pos = new BestellPosition();
			pos.setProdukt(produkt);
			pos.setMenge(posReq.menge());
			pos.setEinzelpreis(produkt.getPreis());
			bestellung.addPosition(pos);
			
			gesamtpreis = gesamtpreis.add(produkt.getPreis().multiply(BigDecimal.valueOf(posReq.menge())));
			
		}
		bestellung.setGesamtpreis(gesamtpreis);
		
		return toResponse(bestellungRepository.save(bestellung));
	
	}
	
	@Transactional
	public BestellungResponse statusAendern(int id, BestellStatus neuerStatus) {
	    Bestellung bestellung = bestellungRepository.findById(id)
	            .orElseThrow(() -> new EntityNotFoundException("Bestellung mit ID " + id + " nicht gefunden"));

	    if (neuerStatus == BestellStatus.STORNIERT && bestellung.getStatus() != BestellStatus.STORNIERT) {
	        for (BestellPosition pos : bestellung.getPositionen()) {
	            Produkt produkt = pos.getProdukt();
	            produkt.setLagerbestand(produkt.getLagerbestand() + pos.getMenge());
	            produktRepository.save(produkt);
	        }
	    }

	    bestellung.setStatus(neuerStatus);
	    return toResponse(bestellungRepository.save(bestellung));
	}


	
	
	
	
	public List<BestellungResponse> meineBestellungen() {
	    return bestellungRepository.findByBenutzerOrderByBestelltAmDesc(aktuellerBenutzer())
	            .stream()
	            .map(this::toResponse)
	            .toList();
	}
	
	
	
	
	
	@Transactional
	public BestellungResponse checkout() {
		return checkout(null);
	}

	@Transactional
	public BestellungResponse checkout(String gutschein) {
		BigDecimal rabattSatz = gutscheinRabatt(gutschein);
		Benutzer benutzer = aktuellerBenutzer();
		Warenkorb warenkorb = warenkorbRepository.findByBenutzer(benutzer).orElseThrow(() -> new IllegalArgumentException("Warenkorb ist leer"));
		if (warenkorb.getItems().isEmpty()) throw new IllegalArgumentException("Warenkorb ist leer") ; 
		
		List<BestellPositionRequest> positionen = warenkorb.getItems().stream()
		        .map(i -> new BestellPositionRequest(i.getProdukt().getId(), i.getMenge()))
		        .toList();

		BestellungResponse response = bestellungAufgeben(new BestellungRequest(positionen));
		Bestellung bestellung = bestellungRepository.findById(response.id())
				.orElseThrow(() -> new EntityNotFoundException("Gespeicherte Bestellung nicht gefunden"));

		if (rabattSatz != null) {
			BigDecimal rabatt = bestellung.getGesamtpreis()
					.multiply(rabattSatz)
					.setScale(2, RoundingMode.HALF_UP);
			bestellung.setGesamtpreis(bestellung.getGesamtpreis().subtract(rabatt));
			bestellung = bestellungRepository.save(bestellung);
		}

		warenkorb.getItems().clear();
		warenkorbRepository.save(warenkorb);

		return toResponse(bestellung);
	}

	private BigDecimal gutscheinRabatt(String gutschein) {
		if (gutschein == null || gutschein.isEmpty()) {
			return null;
		}
		if (gutschein.indexOf(',') >= 0 || gutschein.chars().anyMatch(Character::isWhitespace)) {
			throw new IllegalArgumentException("Ungültiger oder kombinierter Gutscheincode nicht erlaubt");
		}
		return switch (gutschein) {
			case "SAVE10" -> new BigDecimal("0.10");
			case "STUDENT20" -> new BigDecimal("0.20");
			default -> throw new IllegalArgumentException("Ungültiger oder kombinierter Gutscheincode nicht erlaubt");
		};
	}



	public List<BestellungResponse> alleBestellungen(){
		return bestellungRepository.findAllByOrderByBestelltAmDesc()
				.stream()
				.map(this::toResponse)
				.toList();
	}
	private Benutzer aktuellerBenutzer() {
	    String username = SecurityContextHolder.getContext().getAuthentication().getName();
	    return benutzerRepository.findByUsername(username)
	            .orElseThrow(() -> new EntityNotFoundException("Benutzer nicht gefunden"));
	}
	
	
	
	private BestellungResponse toResponse(Bestellung b) {
	    List<BestellPositionResponse> posResponses = b.getPositionen().stream()
	            .map(pos -> new BestellPositionResponse(
	                    pos.getProdukt().getId(),
	                    pos.getProdukt().getName(),
	                    pos.getMenge(),
	                    pos.getEinzelpreis(),
	                    pos.getEinzelpreis().multiply(BigDecimal.valueOf(pos.getMenge()))
	            ))
	            .toList();

	    return new BestellungResponse(
	            b.getId(),
	            b.getBenutzer().getId(),
	            b.getBestelltAm(),
	            b.getStatus(),
	            b.getGesamtpreis(),
	            posResponses
	    );
	}

	
	
	
	
}
