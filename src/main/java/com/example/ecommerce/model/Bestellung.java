package com.example.ecommerce.model;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;


@Entity
public class Bestellung {

	
	@ManyToOne 
	private Benutzer benutzer;
	
	
	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private int id;
	
	
	public LocalDateTime bestelltAm;
	
	@Enumerated(EnumType.STRING)
	private BestellStatus status;
	
	
	private BigDecimal gesamtpreis;
	
	@OneToMany(mappedBy = "bestellung", cascade = CascadeType.ALL, orphanRemoval = true)
	List<BestellPosition> positionen = new ArrayList<>();
	
	
	
	public Bestellung() {};
	
	

	public Bestellung(Benutzer benutzer, LocalDateTime bestelltAm, BestellStatus status, BigDecimal gesamtpreis
			) {
		this.benutzer = benutzer;
		this.bestelltAm = bestelltAm;
		this.status = status;
		this.gesamtpreis = gesamtpreis;
	}



	public Benutzer getBenutzer() {
		return benutzer;
	}

	public void setBenutzer(Benutzer benutzer) {
		this.benutzer = benutzer;
	}

	public int getId() {
		return id;
	}

	public void setId(int id) {
		this.id = id;
	}

	public LocalDateTime getBestelltAm() {
		return bestelltAm;
	}

	public void setBestelltAm(LocalDateTime bestelltAm) {
		this.bestelltAm = bestelltAm;
	}

	public BestellStatus getStatus() {
		return status;
	}

	public void setStatus(BestellStatus status) {
		this.status = status;
	}

	public BigDecimal getGesamtpreis() {
		return gesamtpreis;
	}

	public void setGesamtpreis(BigDecimal gesamtpreis) {
		this.gesamtpreis = gesamtpreis;
	}

	public List<BestellPosition> getPositionen() {
		return positionen;
	}

	public void setPositionen(List<BestellPosition> positionen) {
		this.positionen = positionen;
	}
	
	
public void addPosition(BestellPosition position) {
		this.positionen.add(position);
		position.setBestellung(this);
	}
	
	
}
