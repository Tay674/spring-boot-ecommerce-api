package com.example.ecommerce.controller;

import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.http.HttpStatus;

import com.example.ecommerce.dto.WarenkorbItemRequest;
import com.example.ecommerce.dto.WarenkorbResponse;
import com.example.ecommerce.service.WarenkorbService;

import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/warenkorb")
@Tag(name = "4. Warenkorb", description = "Persönlichen Warenkorb verwalten")
public class WarenkorbController {
	
	private final WarenkorbService warenkorbService;
	
	
	 public WarenkorbController( WarenkorbService warenkorbService) {
		this.warenkorbService = warenkorbService;	
	}
	 
	 
	 @GetMapping
	 @ResponseStatus(HttpStatus.OK)
	 public WarenkorbResponse meinWarenkorb() {
		 return warenkorbService.meinWarenkorb();
	 }
	 
	 
	 @PostMapping("/items")
	 @ResponseStatus(HttpStatus.OK)
	 public WarenkorbResponse produktHinzufuegen(@Valid @RequestBody WarenkorbItemRequest request) {
		 return warenkorbService.produktHinzufuegen(request);
	 }
	 
	 @DeleteMapping("/items/{produktId}")
	 @ResponseStatus(HttpStatus.OK)
	 public WarenkorbResponse itemEntfernen(@PathVariable int produktId) {
		 return warenkorbService.itemEntfernen(produktId);

	 }
}
