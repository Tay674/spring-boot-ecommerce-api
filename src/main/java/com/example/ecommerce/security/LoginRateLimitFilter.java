package com.example.ecommerce.security;

import java.io.IOException;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicLong;

import org.springframework.http.HttpStatus;
import org.springframework.http.HttpMethod;
import org.springframework.web.filter.OncePerRequestFilter;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

public class LoginRateLimitFilter extends OncePerRequestFilter {

	private static final long FENSTER_MS = 60_000L;
	private static final int MAX_ANFRAGEN = 10;
	private static final int MAX_CLIENTS = 10_000;

	private final ConcurrentHashMap<String, Deque<Long>> anfragenNachIp = new ConcurrentHashMap<>();
	private final AtomicLong anfragenZaehler = new AtomicLong();

	@Override
	protected boolean shouldNotFilter(HttpServletRequest request) {
		if (!HttpMethod.POST.matches(request.getMethod())) {
			return true;
		}
		String pfad = request.getRequestURI();
		String kontextpfad = request.getContextPath();
		if (kontextpfad != null && !kontextpfad.isEmpty() && pfad.startsWith(kontextpfad)) {
			pfad = pfad.substring(kontextpfad.length());
		}
		return !"/api/auth/login".equals(pfad) && !"/api/auth/register".equals(pfad);
	}

	@Override
	protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
			FilterChain filterChain) throws ServletException, IOException {
		String clientIp = request.getRemoteAddr();
		if (clientIp == null || clientIp.isBlank()) {
			clientIp = "unknown";
		}

		long jetzt = System.currentTimeMillis();
		if (!erlaubeAnfrage(clientIp, jetzt)) {
			response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
			response.setHeader("Retry-After", "60");
			response.setContentType("application/json");
			response.setCharacterEncoding("UTF-8");
			response.getWriter().write(
					"{\"fehler\":\"Zu viele Authentifizierungsanfragen. Bitte später erneut versuchen.\"}");
			return;
		}
		filterChain.doFilter(request, response);
	}

	private boolean erlaubeAnfrage(String clientIp, long jetzt) {
		if (!anfragenNachIp.containsKey(clientIp) && anfragenNachIp.size() >= MAX_CLIENTS) {
			bereinigeAbgelaufeneAdressen(jetzt);
			if (!anfragenNachIp.containsKey(clientIp) && anfragenNachIp.size() >= MAX_CLIENTS) {
				return false;
			}
		}

		AtomicBoolean erlaubt = new AtomicBoolean();
		anfragenNachIp.compute(clientIp, (ip, zeitpunkte) -> {
			Deque<Long> anfragen = zeitpunkte == null ? new ArrayDeque<>() : zeitpunkte;
			while (!anfragen.isEmpty() && anfragen.peekFirst() <= jetzt - FENSTER_MS) {
				anfragen.removeFirst();
			}
			if (anfragen.size() >= MAX_ANFRAGEN) {
				erlaubt.set(false);
			} else {
				anfragen.addLast(jetzt);
				erlaubt.set(true);
			}
			return anfragen;
		});

		if (anfragenZaehler.incrementAndGet() % 256 == 0) {
			bereinigeAbgelaufeneAdressen(jetzt);
		}
		return erlaubt.get();
	}

	private void bereinigeAbgelaufeneAdressen(long jetzt) {
		anfragenNachIp.forEach((ip, zeitpunkte) -> anfragenNachIp.computeIfPresent(ip, (schluessel, aktuelle) -> {
			while (!aktuelle.isEmpty() && aktuelle.peekFirst() <= jetzt - FENSTER_MS) {
				aktuelle.removeFirst();
			}
			return aktuelle.isEmpty() ? null : aktuelle;
		}));
	}
}
