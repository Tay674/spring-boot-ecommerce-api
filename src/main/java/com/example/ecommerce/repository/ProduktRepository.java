package com.example.ecommerce.repository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import com.example.ecommerce.model.Produkt;

public interface ProduktRepository extends JpaRepository<Produkt, Integer> {
	Page<Produkt> findByNameContainingIgnoreCase(String name, Pageable pageable);
}
