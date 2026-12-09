package com.example.ecommerce.config;

import org.springframework.beans.factory.InitializingBean;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

@Component
@Profile("postgres")
public class PostgresSecretsValidator implements InitializingBean {

	private final String datenbankPasswort;

	public PostgresSecretsValidator(@Value("${spring.datasource.password}") String datenbankPasswort) {
		this.datenbankPasswort = datenbankPasswort;
	}

	@Override
	public void afterPropertiesSet() {
		if (datenbankPasswort.isBlank()) {
			throw new IllegalStateException("DB_PASSWORD muss im postgres-Profil gesetzt sein.");
		}
	}
}
