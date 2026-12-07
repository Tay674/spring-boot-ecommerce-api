package com.example.ecommerce.config;

import java.math.BigDecimal;

import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import com.example.ecommerce.model.Benutzer;
import com.example.ecommerce.model.Produkt;
import com.example.ecommerce.model.Rolle;
import com.example.ecommerce.repository.BenutzerRepository;
import com.example.ecommerce.repository.ProduktRepository;

@Component
public class DataInitializer implements CommandLineRunner {

    private final BenutzerRepository benutzerRepository;
    private final ProduktRepository produktRepository;
    private final PasswordEncoder passwordEncoder;

    public DataInitializer(BenutzerRepository benutzerRepository,
                           ProduktRepository produktRepository,
                           PasswordEncoder passwordEncoder) {
        this.benutzerRepository = benutzerRepository;
        this.produktRepository = produktRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    public void run(String... args) {
        if (!benutzerRepository.existsByUsername("admin")) {
            benutzerRepository.save(new Benutzer(
                "admin",
                "admin@shop.de",
                passwordEncoder.encode("admin123"),
                Rolle.ADMIN
            ));
        }

        if (produktRepository.count() == 0) {
            produktRepository.save(new Produkt("Mechanical Keyboard", "RGB Tastatur mit taktilen Switches", new BigDecimal("129.99"), 15,"/images/keyboard.png",new BigDecimal("129.99")));
            produktRepository.save(new Produkt("Wireless Maus", "Ergonomische Funkmaus mit USB-C", new BigDecimal("49.90"), 30,"/images/maus.png",new BigDecimal("69.99")));
            produktRepository.save(new Produkt("USB-C Hub", "7-in-1 Adapter mit HDMI und Ethernet", new BigDecimal("34.50"), 5,"/images/UsbHub.png",new BigDecimal("34.50")));
        }
    }
}
