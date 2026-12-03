package com.example.ecommerce.dto;

import java.math.BigDecimal;

public record WarenkorbItemResponse(
        int produktId,
        String produktName,
        BigDecimal einzelpreis,
        int menge,
        BigDecimal zwischensumme
) {}
