package com.example.ecommerce.model;

import java.util.ArrayList;
import java.util.List;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OneToOne;

@Entity
public class Warenkorb {
	
	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private int id;
	@OneToOne
	@JoinColumn(unique = true)
	private Benutzer benutzer;
	
	@OneToMany(mappedBy = "warenkorb", cascade = CascadeType.ALL, orphanRemoval = true) 
	private List<WarenkorbItem> items = new ArrayList<>();


	public Warenkorb() {
		
	}
	
	public Warenkorb(Benutzer benutzer) {
		this.benutzer= benutzer;

		
	}
	
	public void setId(int id) {
		this.id = id;
	}
	
	public int getId() {
		return id;
	}
	
	public void setBenutzer(Benutzer benutzer) {
		this.benutzer = benutzer;
	}
	
	public Benutzer getBenutzer() {
		return benutzer;
	}
	
	public void setItems(List<WarenkorbItem> items) {
		this.items = items;
	}
	
	public List<WarenkorbItem> getItems() {
		return items;
	}
	
	
	public void addItem(WarenkorbItem item){
		item.setWarenkorb(this);
		items.add(item);
	}
	
	
	public void removeItem(WarenkorbItem item){
		item.setWarenkorb(null);
		items.remove(item);
	}
}
