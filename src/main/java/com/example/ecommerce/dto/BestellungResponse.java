package com.example.ecommerce.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import com.example.ecommerce.model.BestellStatus;

public record BestellungResponse(
		int id, 
		String benutzername, 
		LocalDateTime bestelltAm,
		BestellStatus status,
		BigDecimal gesamtpreis,
		List<BestellPositionResponse> positionen
) {

}
