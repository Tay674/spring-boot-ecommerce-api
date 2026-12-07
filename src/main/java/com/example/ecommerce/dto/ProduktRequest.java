package com.example.ecommerce.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record ProduktRequest(
		@NotBlank(message = "Produktname darf nicht leer sein") String name,
		String beschreibung,
		@NotNull(message = "Preis ist erforderlich") @DecimalMin(value = "0.01", message = "Preis muss mindestens 0.01 sein") BigDecimal preis,
		@Min(value = 0, message = "Lagerbestand darf nicht negativ sein") int lagerbestand,
		String bildUrl,
		@DecimalMin(value ="0.01") 
		BigDecimal alterPreis,
		LocalDateTime saleBis
		) {

}
