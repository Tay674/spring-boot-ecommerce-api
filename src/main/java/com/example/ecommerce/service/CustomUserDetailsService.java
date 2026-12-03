package com.example.ecommerce.service;

import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

import com.example.ecommerce.model.Benutzer;
import com.example.ecommerce.repository.BenutzerRepository;

@Service
public class CustomUserDetailsService implements UserDetailsService {

	
	private BenutzerRepository benutzerRepository;
	
	
	public CustomUserDetailsService(BenutzerRepository benutzerRepository) {
		this.benutzerRepository = benutzerRepository;
	}
	
	
	
	
	
	@Override
	public UserDetails loadUserByUsername(String username) throws UsernameNotFoundException {
		Benutzer benutzer = benutzerRepository.findByUsername(username).orElseThrow(() -> new UsernameNotFoundException("Benutzer nicht gefunden: " + username));
		return org.springframework.security.core.userdetails.User
		        .withUsername(benutzer.getUsername())
		        .password(benutzer.getPassword())
		        .roles(benutzer.getRolle().name())
		        .build();
	}

}
