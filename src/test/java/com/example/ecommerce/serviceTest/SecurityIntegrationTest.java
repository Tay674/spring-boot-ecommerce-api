package com.example.ecommerce.serviceTest;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

@SpringBootTest
class SecurityIntegrationTest {

    @Autowired
    private WebApplicationContext context;

    private MockMvc mockMvc;

    @BeforeEach
    void setup() {
        mockMvc = MockMvcBuilders
                .webAppContextSetup(context)
                .apply(springSecurity())
                .build();
    }

    @Test
    void produktkatalogIstOeffentlichErreichbar() throws Exception {
        mockMvc.perform(get("/api/produkte"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content").isArray());
    }

    @Test
    void unauthentifizierterCheckoutWirdAbgelehnt() throws Exception {
        String body = """
                {
                  "empfaengerName": "Gast",
                  "strasse": "Testweg 1",
                  "plz": "45657",
                  "ort": "Recklinghausen",
                  "zahlungsart": "PAYPAL"
                }
                """;

        mockMvc.perform(post("/api/bestellungen/checkout")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isForbidden());
    }

    @Test
    void normalerKundeDarfKeineAdminBestellungenSehen() throws Exception {
        mockMvc.perform(get("/api/bestellungen/alle")
                        .with(user("kunde1").roles("CUSTOMER")))
                .andExpect(status().isForbidden());
    }

    @Test
    void adminDarfAlleBestellungenAbrufen() throws Exception {
        mockMvc.perform(get("/api/bestellungen/alle")
                        .with(user("admin").roles("ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isArray());
    }
}