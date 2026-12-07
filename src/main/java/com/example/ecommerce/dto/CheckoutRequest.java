package com.example.ecommerce.dto;

import jakarta.validation.constraints.NotBlank;

public record CheckoutRequest(
        @NotBlank(message = "Empfängername ist erforderlich") String empfaengerName,
        @NotBlank(message = "Straße und Hausnummer sind erforderlich") String strasse,
        @NotBlank(message = "PLZ ist erforderlich") String plz,
        @NotBlank(message = "Ort ist erforderlich") String ort,
        @NotBlank(message = "Bitte eine Zahlungsart wählen") String zahlungsart,
        String gutschein
) {}