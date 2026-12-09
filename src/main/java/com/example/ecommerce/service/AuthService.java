package com.example.ecommerce.service;

import java.nio.charset.StandardCharsets;

import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import com.example.ecommerce.dto.AuthResponse;
import com.example.ecommerce.dto.LoginRequest;
import com.example.ecommerce.dto.RegisterRequest;
import com.example.ecommerce.model.Benutzer;
import com.example.ecommerce.model.Rolle;
import com.example.ecommerce.repository.BenutzerRepository;
import com.example.ecommerce.security.JwtService;


@Service
public class AuthService {
	
	
	private BenutzerRepository benutzerRepository;
	private PasswordEncoder passwordEncoder;
	private JwtService jwtService;
	private AuthenticationManager  authenticationManager;
	private CustomUserDetailsService customUserDetailsService;
	
	public AuthService(BenutzerRepository benutzerRepository,PasswordEncoder passwordEsncoder, JwtService jwtService,AuthenticationManager  authenticationManager, CustomUserDetailsService customUserDetailsService){
		this.benutzerRepository = benutzerRepository;
		this.passwordEncoder = passwordEsncoder;
		this.jwtService = jwtService;
		this.authenticationManager =  authenticationManager;
		this.customUserDetailsService = customUserDetailsService;
		
	}
	
	
	public AuthResponse register(RegisterRequest registerRequest) {
		validiereBcryptPasswort(registerRequest.password());
		if(benutzerRepository.existsByUsername(registerRequest.username()) || benutzerRepository.existsByEmail(registerRequest.email())) {
			throw new IllegalArgumentException("Username oder E-Mail bereits vergeben");
		}
		
		Benutzer benutzer = new Benutzer(registerRequest.username(), registerRequest.email(),passwordEncoder.encode(registerRequest.password()), Rolle.CUSTOMER);
		benutzerRepository.save(benutzer);
		UserDetails userDetails = customUserDetailsService.loadUserByUsername(benutzer.getUsername());
		String token = jwtService.generateToken(userDetails);
		
		return new AuthResponse(token, benutzer.getUsername(), benutzer.getRolle().name());
	
	}
	
	public AuthResponse login(LoginRequest request) {
	validiereBcryptPasswort(request.password());
	authenticationManager.authenticate(new UsernamePasswordAuthenticationToken(request.username(), request.password()));
		
	UserDetails userDetails = customUserDetailsService.loadUserByUsername(request.username()); 
	Benutzer benutzer = benutzerRepository.findByUsername(request.username()).orElseThrow();
	String token = jwtService.generateToken(userDetails);
	
	return new AuthResponse(token, benutzer.getUsername(), benutzer.getRolle().name());
	
	}

	private void validiereBcryptPasswort(String passwort) {
		if (passwort.getBytes(StandardCharsets.UTF_8).length > 72) {
			throw new IllegalArgumentException("Passwort darf höchstens 72 UTF-8-Bytes umfassen");
		}
	}
	

}
