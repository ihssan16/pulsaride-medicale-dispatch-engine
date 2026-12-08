package com.pulsaride.dispatch.api;

import com.pulsaride.dispatch.service.TriageFeedbackService;
import java.util.List;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@ConditionalOnProperty(name = "pulsaride.triage.feedback.enabled", havingValue = "true")
@RequestMapping({"/triage-feedback", "/api/v2/triage-feedback"})
public class TriageFeedbackExportController {
    private final TriageFeedbackService feedbackService;

    public TriageFeedbackExportController(TriageFeedbackService feedbackService) {
        this.feedbackService = feedbackService;
    }

    @GetMapping("/training-export")
    public List<TriageFeedbackResponse> exportTrainingFeedback() {
        return feedbackService.exportTrainingFeedback()
                .stream()
                .map(TriageFeedbackResponse::from)
                .toList();
    }
}
