package com.example.ecommerce.controller;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.example.ecommerce.dto.ProduktRequest;
import com.example.ecommerce.dto.ProduktResponse;
import com.example.ecommerce.service.ProduktService;

import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;




@RestController
@RequestMapping("/api/produkte")
@Tag(name = "3. Bestellungen", description = "Bestellungen aufgeben, Historie abrufen und Status verwalten")
public class ProduktController {
	
	private ProduktService produktService;
	
	
	public ProduktController(ProduktService produktService) {
		this.produktService = produktService;
	}
	
	
	@GetMapping
	public Page<ProduktResponse> alleProdukte(@RequestParam(required = false) String suche,Pageable pageable){
		return produktService.alleProdukte(suche, pageable);
	}
	
	@GetMapping("/{id}")
	public	ProduktResponse produktNachId(@PathVariable int id){
		return produktService.produktNachId(id);
	}

	
	@PostMapping
	@PreAuthorize("hasRole('ADMIN')")
	@ResponseStatus(HttpStatus.CREATED)
	public ProduktResponse neuesProdukt(@Valid @RequestBody ProduktRequest request) {
		return produktService.neuesProdukt(request);
	}
	
	
	@PutMapping("/{id}")
	@PreAuthorize("hasRole('ADMIN')")
	public  ProduktResponse updateProdukt(@PathVariable int id, @Valid @RequestBody ProduktRequest request){
		return produktService.updateProdukt(id, request);
	}
	
	
	@DeleteMapping("/{id}")
	@PreAuthorize("hasRole('ADMIN')")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void deleteProdukt(@PathVariable int id) {
	produktService.deleteProdukt(id);
	}

}
