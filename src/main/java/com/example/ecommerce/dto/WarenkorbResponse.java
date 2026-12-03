package com.example.ecommerce.dto;

import java.math.BigDecimal;
import java.util.List;

public record WarenkorbResponse(
        int warenkorbId,
        List<WarenkorbItemResponse> items,
        BigDecimal gesamtpreis
) {}
