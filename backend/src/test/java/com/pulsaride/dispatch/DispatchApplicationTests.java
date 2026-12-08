package com.pulsaride.dispatch;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
class DispatchApplicationTests {
    @Autowired
    private MockMvc mockMvc;

    @Test
    void triageFeedbackRoutesAreDisabledByDefault() throws Exception {
        mockMvc.perform(get("/api/v2/triage-feedback/training-export"))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/api/v2/requests/example/triage-feedback"))
                .andExpect(status().isNotFound());
    }
}
