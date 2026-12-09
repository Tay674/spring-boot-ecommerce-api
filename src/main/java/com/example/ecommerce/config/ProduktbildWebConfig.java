package com.example.ecommerce.config;

import java.nio.file.Path;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class ProduktbildWebConfig implements WebMvcConfigurer {

	private final String uploadResourceLocation;

	public ProduktbildWebConfig(@Value("${app.upload-dir:uploads/images}") String uploadVerzeichnis) {
		String uri = Path.of(uploadVerzeichnis).toAbsolutePath().normalize().toUri().toString();
		this.uploadResourceLocation = uri.endsWith("/") ? uri : uri + "/";
	}

	@Override
	public void addResourceHandlers(ResourceHandlerRegistry registry) {
		registry.addResourceHandler("/uploads/images/**")
				.addResourceLocations(uploadResourceLocation);
	}
}
