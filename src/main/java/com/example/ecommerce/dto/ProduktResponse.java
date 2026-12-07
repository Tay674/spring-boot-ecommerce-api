package com.example.ecommerce.dto;

import java.math.BigDecimal;

public record ProduktResponse(
		int id,
		String name,
		String beschreibung, 
		BigDecimal preis, 
		int lagerbestand,
		String bildUrl,
		BigDecimal alterPreis) {

}
