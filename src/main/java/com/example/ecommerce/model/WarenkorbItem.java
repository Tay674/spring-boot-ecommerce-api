package com.example.ecommerce.model;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.ManyToOne;

@Entity
public class WarenkorbItem {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private int id;
	@ManyToOne
	private Warenkorb warenkorb ;
	@ManyToOne 
	private Produkt produkt;
	private int menge;
	
	
	public WarenkorbItem() {
		
	}
	
	public WarenkorbItem(Warenkorb warenkorb,Produkt produkt,int menge) {
		this.warenkorb= warenkorb;
		this.produkt=produkt;
		this.menge = menge;
	}
	
	public void setWarenkorb(Warenkorb warenkorb) {
		this.warenkorb = warenkorb;
	}
	
	public Warenkorb getWarenkorb() {
		return warenkorb;
	}
	
	
	public void setProdukt(Produkt produkt) {
		this.produkt = produkt;
	}
	
	public Produkt getProdukt() {
		return produkt;
	}
	
	public void setMenge(int menge) {
		this.menge = menge;
	}
	
	public int getMenge() {
		return menge;
	}
	
	public void setId(int id) {
		this.id = id;
	}
	
	public int getId() {
		return id;
	}
	
	
}
