package com.example.ecommerce.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.example.ecommerce.dto.BestellPositionRequest;
import com.example.ecommerce.dto.BestellPositionResponse;
import com.example.ecommerce.dto.BestellungRequest;
import com.example.ecommerce.dto.BestellungResponse;
import com.example.ecommerce.dto.CheckoutRequest;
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

    public BestellungService(BestellungRepository bestellungRepository,
                             ProduktRepository produktRepository,
                             BenutzerRepository benutzerRepository,
                             WarenkorbRepository warenkorbRepository) {
        this.bestellungRepository = bestellungRepository;
        this.produktRepository = produktRepository;
        this.benutzerRepository = benutzerRepository;
        this.warenkorbRepository = warenkorbRepository;
    }

    @Transactional
    public BestellungResponse bestellungAufgeben(BestellungRequest request) {
        Bestellung gespeicherteBestellung = erstelleBestellungEntity(request);
        return toResponse(gespeicherteBestellung);
    }

    @Transactional
    public BestellungResponse checkout(CheckoutRequest request) {
        BigDecimal rabattSatz = gutscheinRabatt(request.gutschein());
        String gutscheinCode = rabattSatz == null ? null : request.gutschein().toUpperCase(Locale.ROOT);
        Benutzer benutzer = aktuellerBenutzer();

        Warenkorb warenkorb = warenkorbRepository.findByBenutzer(benutzer)
                .orElseThrow(() -> new IllegalArgumentException("Warenkorb ist leer"));
        if (warenkorb.getItems().isEmpty()) {
            throw new IllegalArgumentException("Warenkorb ist leer");
        }

        BigDecimal regulaereZwischensumme = BigDecimal.ZERO;
        boolean hatRegulaereArtikel = false;
        for (var item : warenkorb.getItems()) {
            Produkt produkt = item.getProdukt();
            if (!istSaleArtikel(produkt)) {
                hatRegulaereArtikel = true;
                regulaereZwischensumme = regulaereZwischensumme.add(
                        produkt.getPreis().multiply(BigDecimal.valueOf(item.getMenge())));
            }
        }

        if (rabattSatz != null && !hatRegulaereArtikel) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Gutscheine können nicht auf bereits reduzierte SALE-Artikel angewendet werden.");
        }

        List<BestellPositionRequest> positionen = warenkorb.getItems().stream()
                .map(i -> new BestellPositionRequest(i.getProdukt().getId(), i.getMenge()))
                .toList();

        Bestellung bestellung = erstelleBestellungEntity(new BestellungRequest(positionen));

        if (rabattSatz != null) {
            BigDecimal rabatt = regulaereZwischensumme
                    .multiply(rabattSatz)
                    .setScale(2, RoundingMode.HALF_UP);
            bestellung.setGesamtpreis(bestellung.getGesamtpreis().subtract(rabatt));
            bestellung.setGutschein(gutscheinCode);
        }

        bestellung.setEmpfaengerName(request.empfaengerName());
        bestellung.setStrasse(request.strasse());
        bestellung.setPlz(request.plz());
        bestellung.setOrt(request.ort());
        bestellung.setZahlungsart(request.zahlungsart());

        Bestellung finalBestellung = bestellungRepository.save(bestellung);

        warenkorb.getItems().clear();
        warenkorbRepository.save(warenkorb);

        return toResponse(finalBestellung);
    }

    public List<BestellungResponse> meineBestellungen() {
        Benutzer benutzer = aktuellerBenutzer();
        return bestellungRepository.findByBenutzerOrderByBestelltAmDesc(benutzer).stream()
                .map(this::toResponse)
                .toList();
    }

    public List<BestellungResponse> alleBestellungen() {
        return bestellungRepository.findAllByOrderByBestelltAmDesc().stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public BestellungResponse statusAendern(int id, BestellStatus neuerStatus) {
        Bestellung bestellung = bestellungRepository.findById(id)
                .orElseThrow(() -> new EntityNotFoundException("Bestellung mit ID " + id + " nicht gefunden"));

        if (bestellung.getStatus() == BestellStatus.STORNIERT) {
            throw new IllegalArgumentException("Eine bereits stornierte Bestellung kann nicht mehr geändert werden");
        }

        if (neuerStatus == BestellStatus.STORNIERT) {
            for (BestellPosition pos : bestellung.getPositionen()) {
                Produkt produkt = pos.getProdukt();
                produkt.setLagerbestand(produkt.getLagerbestand() + pos.getMenge());
                produktRepository.save(produkt);
            }
        }

        bestellung.setStatus(neuerStatus);
        return toResponse(bestellungRepository.save(bestellung));
    }

    private Bestellung erstelleBestellungEntity(BestellungRequest request) {
        Benutzer benutzer = aktuellerBenutzer();
        Bestellung bestellung = new Bestellung();
        bestellung.setBenutzer(benutzer);
        bestellung.setBestelltAm(LocalDateTime.now());
        bestellung.setStatus(BestellStatus.NEU);

        BigDecimal gesamtpreis = BigDecimal.ZERO;

        for (BestellPositionRequest posReq : request.positionen()) {
            Produkt produkt = produktRepository.findById(posReq.produktId())
                    .orElseThrow(() -> new EntityNotFoundException("Produkt mit ID " + posReq.produktId() + " nicht gefunden"));

            if (produkt.getLagerbestand() < posReq.menge()) {
                throw new IllegalArgumentException("Nicht genügend Lagerbestand für: " + produkt.getName());
            }

            produkt.setLagerbestand(produkt.getLagerbestand() - posReq.menge());
            produktRepository.save(produkt);

            BestellPosition position = new BestellPosition(bestellung, produkt, posReq.menge(), produkt.getPreis());
            bestellung.addPosition(position);

            BigDecimal posSumme = produkt.getPreis().multiply(BigDecimal.valueOf(posReq.menge()));
            gesamtpreis = gesamtpreis.add(posSumme);
        }

        bestellung.setGesamtpreis(gesamtpreis);
        return bestellungRepository.save(bestellung);
    }

    private BigDecimal gutscheinRabatt(String gutschein) {
        if (gutschein == null || gutschein.isBlank()) {
            return null;
        }
        if (!gutschein.equals(gutschein.trim()) || !gutschein.matches("^[A-Za-z0-9]{4,15}$")) {
            throw new IllegalArgumentException("Ungültiger oder kombinierter Gutscheincode nicht erlaubt");
        }
        return switch (gutschein.toUpperCase(Locale.ROOT)) {
            case "SAVE10" -> new BigDecimal("0.10");
            case "STUDENT20" -> new BigDecimal("0.20");
            default -> throw new IllegalArgumentException("Unbekannter Gutscheincode: " + gutschein);
        };
    }

    private boolean istSaleArtikel(Produkt produkt) {
        return produkt.getAlterPreis() != null
                && produkt.getAlterPreis().compareTo(produkt.getPreis()) > 0;
    }

    private Benutzer aktuellerBenutzer() {
        String username = SecurityContextHolder.getContext().getAuthentication().getName();
        return benutzerRepository.findByUsername(username)
                .orElseThrow(() -> new EntityNotFoundException("Benutzer nicht gefunden"));
    }

    private BestellungResponse toResponse(Bestellung b) {
        List<BestellPositionResponse> posResponses = b.getPositionen().stream()
                .map(pos -> {
                    BigDecimal zwischensumme = pos.getEinzelpreis().multiply(BigDecimal.valueOf(pos.getMenge()));
                    return new BestellPositionResponse(
                            pos.getProdukt().getId(),
                            pos.getProdukt().getName(),
                            pos.getMenge(),
                            pos.getEinzelpreis(),
                            zwischensumme
                    );
                })
                .toList();

        return new BestellungResponse(
                b.getId(),
                b.getBenutzer().getId(),
                b.getBestelltAm(),
                b.getStatus(),
                b.getGesamtpreis(),
                posResponses,
                b.getEmpfaengerName(),
                b.getStrasse(),
                b.getPlz(),
                b.getOrt(),
                b.getZahlungsart(),
                b.getGutschein()
        );
    }
}