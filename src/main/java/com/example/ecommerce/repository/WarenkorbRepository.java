package com.example.ecommerce.repository;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.example.ecommerce.model.Benutzer;
import com.example.ecommerce.model.Warenkorb;

public interface WarenkorbRepository extends JpaRepository<Warenkorb, Integer> {

    Optional<Warenkorb> findByBenutzer(Benutzer benutzer);

}
