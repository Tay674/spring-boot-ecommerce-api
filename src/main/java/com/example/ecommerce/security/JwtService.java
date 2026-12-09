package com.example.ecommerce.security;

import java.nio.charset.StandardCharsets;
import java.util.Date;

import javax.crypto.SecretKey;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Service;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;

@Service
public class JwtService {

	private final String secret;
	private final long expiration;

	public JwtService(@Value("${jwt.secret}") String secret,
			@Value("${jwt.expiration}") long expiration) {
		if (secret == null || secret.getBytes(StandardCharsets.UTF_8).length < 32) {
			throw new IllegalStateException("JWT-Schlüssel muss mindestens 32 UTF-8-Bytes lang sein.");
		}
		if (expiration <= 0) {
			throw new IllegalStateException("JWT-Laufzeit muss größer als 0 sein.");
		}
		this.secret = secret;
		this.expiration = expiration;
	}
	

public String generateToken(UserDetails userDetails) {
	
	return Jwts.builder().subject(userDetails.getUsername()).issuedAt(new Date()).expiration(new Date((System.currentTimeMillis() + expiration))).signWith(getSigningKey()).compact();
}


public String extractUsername(String token) {
	return Jwts.parser().verifyWith(getSigningKey()).build().parseSignedClaims(token).getPayload().getSubject();
}

public boolean isTokenValid(String token, UserDetails userDetails) {
    String username = extractUsername(token);
    return username.equals(userDetails.getUsername()) && !extractExpiration(token).before(new Date());
}




private SecretKey getSigningKey() {
	return Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
}


private Date extractExpiration(String token) {
    return Jwts.parser()
            .verifyWith(getSigningKey())
            .build()
            .parseSignedClaims(token)
            .getPayload()
            .getExpiration();
}




}
