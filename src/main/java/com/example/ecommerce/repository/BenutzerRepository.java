package com.example.ecommerce.repository;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.example.ecommerce.model.Benutzer;

public interface BenutzerRepository extends JpaRepository<Benutzer, Integer> {
	Optional<Benutzer> findByUsername(String username);
	
	boolean existsByUsername(String username);
	
	
	boolean existsByEmail(String email);
}
