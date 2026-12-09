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


	private String empfaengerName;
	private String strasse;
	private String plz;
	private String ort;
	private String zahlungsart;
	private String gutschein;
	
	public Bestellung() {};
	
	

	public Bestellung(Benutzer benutzer, LocalDateTime bestelltAm, BestellStatus status, BigDecimal gesamtpreis,
			String empfaengerName, String strasse, String plz, String ort, String zahlungsart) {
		this.benutzer = benutzer;
		this.bestelltAm = bestelltAm;
		this.status = status;
		this.gesamtpreis = gesamtpreis;
		this.empfaengerName = empfaengerName;
		this.strasse = strasse;
		this.plz = plz;
		this.ort = ort;
		this.zahlungsart = zahlungsart;	
		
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
	
	public String getEmpfaengerName() {
		return empfaengerName;
	}	
	public void setEmpfaengerName(String empfaengerName) {
		this.empfaengerName = empfaengerName;
	}

	public String getStrasse() {
		return strasse;
	}

	public void setStrasse(String strasse) {
		this.strasse = strasse;
	}

	public String getPlz() {
		return plz;
	}

	public void setPlz(String plz) {
		this.plz = plz;
	}

	public String getOrt() {
		return ort;
	}
	
	public void setOrt(String ort) {
		this.ort = ort;
	}

	public String getZahlungsart() {
		return zahlungsart;
	}

	public void setZahlungsart(String zahlungsart) {
		this.zahlungsart = zahlungsart;
	}

	public String getGutschein() {
		return gutschein;
	}

	public void setGutschein(String gutschein) {
		this.gutschein = gutschein;
	}

}
