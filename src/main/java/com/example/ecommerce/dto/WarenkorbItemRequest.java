package com.example.ecommerce.dto;

import jakarta.validation.constraints.Min;

public record WarenkorbItemRequest(
        int produktId,
        @Min(value = 1, message = "Menge muss mindestens 1 sein") int menge
) {}
