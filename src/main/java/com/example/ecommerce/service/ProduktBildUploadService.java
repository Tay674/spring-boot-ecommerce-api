package com.example.ecommerce.service;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.util.Iterator;
import java.util.Locale;
import java.util.UUID;

import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ProduktBildUploadService {

	private static final int MAX_DATEIGROESSE = 5 * 1024 * 1024;
	private static final long MAX_PIXEL = 40_000_000L;

	private final Path uploadVerzeichnis;

	public ProduktBildUploadService(@Value("${app.upload-dir:uploads/images}") String uploadVerzeichnis) {
		this.uploadVerzeichnis = Path.of(uploadVerzeichnis).toAbsolutePath().normalize();
	}

	public String speichere(MultipartFile datei) {
		if (datei == null || datei.isEmpty()) {
			throw ungueltigeDatei();
		}
		if (datei.getSize() > MAX_DATEIGROESSE) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Das Bild darf höchstens 5 MB groß sein.");
		}

		String inhaltstyp = datei.getContentType();
		String endung = endungFuer(inhaltstyp);
		byte[] inhalt;
		try {
			inhalt = datei.getBytes();
		} catch (IOException e) {
			throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR,
					"Die hochgeladene Datei konnte nicht gelesen werden.", e);
		}
		if (inhalt.length > MAX_DATEIGROESSE) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Das Bild darf höchstens 5 MB groß sein.");
		}

		try {
			if (!istGueltigesBild(inhalt, inhaltstyp)) {
				throw ungueltigeDatei();
			}
		} catch (IOException e) {
			throw ungueltigeDatei();
		}

		String dateiname = UUID.randomUUID() + endung;
		Path ziel = uploadVerzeichnis.resolve(dateiname).normalize();
		if (!ziel.startsWith(uploadVerzeichnis)) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Ungültiger Bildpfad.");
		}
		try {
			Files.createDirectories(uploadVerzeichnis);
			Files.write(ziel, inhalt, StandardOpenOption.CREATE_NEW, StandardOpenOption.WRITE);
		} catch (IOException e) {
			throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR,
					"Das Produktbild konnte nicht gespeichert werden.", e);
		}
		return "/uploads/images/" + dateiname;
	}

	private String endungFuer(String inhaltstyp) {
		if (inhaltstyp == null) {
			throw ungueltigeDatei();
		}
		return switch (inhaltstyp.toLowerCase(Locale.ROOT)) {
			case "image/png" -> ".png";
			case "image/jpeg" -> ".jpg";
			case "image/webp" -> ".webp";
			default -> throw ungueltigeDatei();
		};
	}

	private boolean istGueltigesBild(byte[] inhalt, String inhaltstyp) throws IOException {
		return switch (inhaltstyp.toLowerCase(Locale.ROOT)) {
			case "image/png" -> hatSignatur(inhalt, new byte[] {
					(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A
			}) && istDekodierbaresBild(inhalt, "png");
			case "image/jpeg" -> inhalt.length >= 4
					&& (inhalt[0] & 0xFF) == 0xFF && (inhalt[1] & 0xFF) == 0xD8
					&& (inhalt[inhalt.length - 2] & 0xFF) == 0xFF
					&& (inhalt[inhalt.length - 1] & 0xFF) == 0xD9
					&& istDekodierbaresBild(inhalt, "jpeg");
			case "image/webp" -> istWebpContainer(inhalt);
			default -> false;
		};
	}

	private boolean istDekodierbaresBild(byte[] inhalt, String erwartetesFormat) throws IOException {
		try (ImageInputStream bildStream = ImageIO.createImageInputStream(new ByteArrayInputStream(inhalt))) {
			if (bildStream == null) {
				return false;
			}
			Iterator<ImageReader> leser = ImageIO.getImageReaders(bildStream);
			if (!leser.hasNext()) {
				return false;
			}
			ImageReader bildLeser = leser.next();
			try {
				bildLeser.setInput(bildStream, true, true);
				if (!erwartetesFormat.equalsIgnoreCase(bildLeser.getFormatName())) {
					return false;
				}
				int breite = bildLeser.getWidth(0);
				int hoehe = bildLeser.getHeight(0);
				return breite > 0 && hoehe > 0 && (long) breite * hoehe <= MAX_PIXEL;
			} finally {
				bildLeser.dispose();
			}
		}
	}

	private boolean istWebpContainer(byte[] inhalt) {
		if (inhalt.length < 20 || !ascii(inhalt, 0, "RIFF") || !ascii(inhalt, 8, "WEBP")) {
			return false;
		}
		long riffLaenge = Integer.toUnsignedLong(
				ByteBuffer.wrap(inhalt, 4, 4).order(ByteOrder.LITTLE_ENDIAN).getInt());
		if (riffLaenge != inhalt.length - 8L) {
			return false;
		}

		int position = 12;
		boolean hatBildChunk = false;
		while (position + 8 <= inhalt.length) {
			String chunk = new String(inhalt, position, 4, StandardCharsets.US_ASCII);
			long chunkLaenge = Integer.toUnsignedLong(
					ByteBuffer.wrap(inhalt, position + 4, 4).order(ByteOrder.LITTLE_ENDIAN).getInt());
			long naechstePosition = position + 8L + chunkLaenge + (chunkLaenge & 1);
			if (chunkLaenge == 0 || naechstePosition > inhalt.length) {
				return false;
			}
			if ("VP8 ".equals(chunk) || "VP8L".equals(chunk) || "VP8X".equals(chunk)) {
				hatBildChunk = true;
			}
			position = (int) naechstePosition;
		}
		return hatBildChunk && position == inhalt.length;
	}

	private boolean hatSignatur(byte[] inhalt, byte[] signatur) {
		if (inhalt.length < signatur.length) {
			return false;
		}
		for (int i = 0; i < signatur.length; i++) {
			if (inhalt[i] != signatur[i]) {
				return false;
			}
		}
		return true;
	}

	private boolean ascii(byte[] inhalt, int position, String wert) {
		return position + wert.length() <= inhalt.length
				&& wert.equals(new String(inhalt, position, wert.length(), StandardCharsets.US_ASCII));
	}

	private ResponseStatusException ungueltigeDatei() {
		return new ResponseStatusException(HttpStatus.BAD_REQUEST,
				"Nur gültige PNG-, JPEG- oder WebP-Bilder bis 5 MB sind erlaubt.");
	}
}
