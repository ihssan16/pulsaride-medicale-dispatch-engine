package com.pulsaride.dispatch.api;

import com.pulsaride.dispatch.service.TriageFeedbackService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@ConditionalOnProperty(name = "pulsaride.triage.feedback.enabled", havingValue = "true")
@RequestMapping({"/requests", "/api/v2/requests"})
public class TriageFeedbackController {
    private final TriageFeedbackService feedbackService;

    public TriageFeedbackController(TriageFeedbackService feedbackService) {
        this.feedbackService = feedbackService;
    }

    @PostMapping("/{requestId}/triage-feedback")
    @ResponseStatus(HttpStatus.CREATED)
    public TriageFeedbackResponse create(
            @PathVariable String requestId,
            @Valid @RequestBody TriageFeedbackRequest command
    ) {
        return TriageFeedbackResponse.from(feedbackService.create(requestId, command));
    }

    @GetMapping("/{requestId}/triage-feedback")
    public List<TriageFeedbackResponse> list(@PathVariable String requestId) {
        return feedbackService.findByRequest(requestId)
                .stream()
                .map(TriageFeedbackResponse::from)
                .toList();
    }
}
