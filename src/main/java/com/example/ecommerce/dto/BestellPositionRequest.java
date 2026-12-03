package com.example.ecommerce.dto;

import jakarta.validation.constraints.Min;

public record BestellPositionRequest( 
			int produktId,
			@Min(1) int menge) {

}
