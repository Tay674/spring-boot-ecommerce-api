package com.example.ecommerce.dto;

public record AuthResponse(
		String token,
		String username,
		String rolle) {

}
