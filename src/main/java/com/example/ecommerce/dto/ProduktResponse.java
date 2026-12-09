package com.example.ecommerce.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

import com.example.ecommerce.model.ProduktKategorie;

public record ProduktResponse(
		int id,
		String name,
		String beschreibung, 
		BigDecimal preis, 
		int lagerbestand,
		String bildUrl,
		BigDecimal alterPreis,
		LocalDateTime saleBis,
		ProduktKategorie kategorie) {

}
