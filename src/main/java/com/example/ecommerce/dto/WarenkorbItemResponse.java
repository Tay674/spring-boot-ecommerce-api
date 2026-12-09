package com.example.ecommerce.dto;

import java.math.BigDecimal;

public record WarenkorbItemResponse(
        int produktId,
        String produktName,
        BigDecimal einzelpreis,
        BigDecimal alterPreis,
        int menge,
        BigDecimal zwischensumme
) {}
