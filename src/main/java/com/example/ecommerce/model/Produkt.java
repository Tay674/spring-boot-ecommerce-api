package com.example.ecommerce.model;

import java.math.BigDecimal;
import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Version;

@Entity
public class Produkt {
	
	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private int id;

	@Version
	private Long version;
	
	@Column(nullable = false)
	private String name;
	
	
	private String beschreibung;

	@Enumerated(EnumType.STRING)
	private ProduktKategorie kategorie = ProduktKategorie.SONSTIGES;
	
	
	@Column(nullable = false, precision = 10, scale = 2)
	private BigDecimal preis;
	
	@Column(nullable = false)
	private int lagerbestand;
	
	private String bildUrl;
	
	@Column(precision = 10, scale = 2)
	private BigDecimal alterPreis;

	private LocalDateTime saleBis;

	
public Produkt() {}

	public Produkt( String name, String beschreibung, BigDecimal preis,int lagerbestand,String bildUrl,BigDecimal alterPreis) {
		this(name, beschreibung, preis, lagerbestand, bildUrl, alterPreis, null);
	}

	public Produkt(String name, String beschreibung, BigDecimal preis, int lagerbestand, String bildUrl,
			BigDecimal alterPreis, LocalDateTime saleBis) {
		this(name, beschreibung, preis, lagerbestand, bildUrl, alterPreis, saleBis, ProduktKategorie.SONSTIGES);
	}

	public Produkt(String name, String beschreibung, BigDecimal preis, int lagerbestand, String bildUrl,
			BigDecimal alterPreis, LocalDateTime saleBis, ProduktKategorie kategorie) {
		this.name = name;
		this.beschreibung = beschreibung;
		this.preis = preis;
		this.lagerbestand = lagerbestand;
		this.bildUrl = bildUrl;
		this.alterPreis = alterPreis;
		this.saleBis = saleBis;
		this.kategorie = kategorie == null ? ProduktKategorie.SONSTIGES : kategorie;
	}


	public int getId() {
		return id;
	}


	public void setId(int id) {
		this.id = id;
	}


	public String getName() {
		return name;
	}


	public void setName(String name) {
		this.name = name;
	}


	public String getBeschreibung() {
		return beschreibung;
	}


	public void setBeschreibung(String beschreibung) {
		this.beschreibung = beschreibung;
	}

	public ProduktKategorie getKategorie() {
		return kategorie;
	}

	public void setKategorie(ProduktKategorie kategorie) {
		this.kategorie = kategorie == null ? ProduktKategorie.SONSTIGES : kategorie;
	}


	public BigDecimal getPreis() {
		return preis;
	}


	public void setPreis(BigDecimal preis) {
		this.preis = preis;
	}

	public int getLagerbestand() {
		return lagerbestand;
	}

	public void setLagerbestand(int lagerbestand) {
		this.lagerbestand = lagerbestand;
	}
	
	public void setBildUrl(String bildUrl) {
		this.bildUrl = bildUrl;
	}
	
	public String getBildUrl() {
		return bildUrl;
	}

	public void setAlterPreis(BigDecimal alterPreis){
		this.alterPreis = alterPreis;
	}

	public BigDecimal getAlterPreis (){
		return  alterPreis;
	}

	public LocalDateTime getSaleBis() {
		return saleBis;
	}

	public void setSaleBis(LocalDateTime saleBis) {
		this.saleBis = saleBis;
	}

}
