package com.example.ecommerce.dto;

import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;

public record BestellungRequest(
		@NotEmpty(message = "Die Bestellung darf nicht leer sein") @Valid List<BestellPositionRequest> positionen) {

}
