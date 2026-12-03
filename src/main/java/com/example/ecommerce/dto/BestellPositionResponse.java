package com.example.ecommerce.dto;

import java.math.BigDecimal;

public record BestellPositionResponse(
		int produktId,
		String produktName, 
		int menge,
		BigDecimal einzelpreis, 
		BigDecimal zwischensumme) {

}
