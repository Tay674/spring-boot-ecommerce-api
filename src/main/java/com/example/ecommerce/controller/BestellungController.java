package com.example.ecommerce.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;

import com.example.ecommerce.dto.BestellungRequest;
import com.example.ecommerce.dto.BestellungResponse;
import com.example.ecommerce.dto.CheckoutRequest;
import com.example.ecommerce.model.BestellStatus;
import com.example.ecommerce.service.BestellungService;

import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/bestellungen")
@Tag(name = "2. Produktkatalog", description = "Produkte durchsuchen (öffentlich) und verwalten (Admin)")
public class BestellungController {

	private final BestellungService bestellungService;
	
	
	public BestellungController(BestellungService bestellungService) {
		this.bestellungService = bestellungService;
	}
	
	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	public BestellungResponse bestellungAufgeben(@Valid @RequestBody BestellungRequest request) {
		return bestellungService.bestellungAufgeben(request);
	}
	
	
	@GetMapping("/meine")
	public List<BestellungResponse> meineBestellungen(){
		return bestellungService.meineBestellungen();
	}
	
	@PatchMapping("/{id}/status")
	@PreAuthorize("hasRole('ADMIN')")
	 public BestellungResponse statusAendern(@PathVariable int id, @RequestParam BestellStatus status) {
		return bestellungService.statusAendern(id, status);
	}
	
	
	@GetMapping("/alle")
	@PreAuthorize("hasRole('ADMIN')")
	public List<BestellungResponse> alleBestellungen(){
		return bestellungService.alleBestellungen();
	}
	
	@PostMapping("/checkout")
@ResponseStatus(HttpStatus.CREATED)
public BestellungResponse checkout(@Valid @RequestBody CheckoutRequest request) {
    return bestellungService.checkout(request);
}

	
}
