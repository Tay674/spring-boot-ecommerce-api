package com.example.ecommerce.repository;

import java.time.LocalDateTime;
import java.util.List;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.example.ecommerce.model.Produkt;
import com.example.ecommerce.model.ProduktKategorie;

public interface ProduktRepository extends JpaRepository<Produkt, Integer> {
	Page<Produkt> findByNameContainingIgnoreCase(String name, Pageable pageable);
	@Query("""
			select p from Produkt p
			where p.kategorie = :kategorie
			   or (:inklusiveOhneKategorie = true and p.kategorie is null)
			""")
	Page<Produkt> findeNachKategorie(@Param("kategorie") ProduktKategorie kategorie,
			@Param("inklusiveOhneKategorie") boolean inklusiveOhneKategorie, Pageable pageable);

	@Query("""
			select p from Produkt p
			where lower(p.name) like lower(concat('%', :suche, '%'))
			  and (p.kategorie = :kategorie
			       or (:inklusiveOhneKategorie = true and p.kategorie is null))
			""")
	Page<Produkt> sucheNachNameUndKategorie(@Param("suche") String suche,
			@Param("kategorie") ProduktKategorie kategorie,
			@Param("inklusiveOhneKategorie") boolean inklusiveOhneKategorie, Pageable pageable);

	List<Produkt> findBySaleBisBeforeAndAlterPreisIsNotNull(LocalDateTime zeitpunkt);
}
