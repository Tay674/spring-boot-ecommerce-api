package com.example.ecommerce.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import com.example.ecommerce.model.Benutzer;
import com.example.ecommerce.model.Bestellung;

public interface BestellungRepository extends JpaRepository<Bestellung, Integer>{
	List<Bestellung> findByBenutzerOrderByBestelltAmDesc(Benutzer benutzer);

	List<Bestellung> findAllByOrderByBestelltAmDesc();
	

}
