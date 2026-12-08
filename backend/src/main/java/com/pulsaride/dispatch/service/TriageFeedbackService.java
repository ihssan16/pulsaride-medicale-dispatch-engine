package com.pulsaride.dispatch.service;

import com.pulsaride.dispatch.api.TriageFeedbackRequest;
import com.pulsaride.dispatch.domain.DispatchRequest;
import com.pulsaride.dispatch.domain.TriageFeedback;
import com.pulsaride.dispatch.repository.DispatchRequestRepository;
import com.pulsaride.dispatch.repository.TriageFeedbackRepository;
import jakarta.persistence.EntityNotFoundException;
import java.time.OffsetDateTime;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TriageFeedbackService {
    private final DispatchRequestRepository requestRepository;
    private final TriageFeedbackRepository feedbackRepository;

    public TriageFeedbackService(
            DispatchRequestRepository requestRepository,
            TriageFeedbackRepository feedbackRepository
    ) {
        this.requestRepository = requestRepository;
        this.feedbackRepository = feedbackRepository;
    }

    @Transactional
    public TriageFeedback create(String requestId, TriageFeedbackRequest command) {
        DispatchRequest request = requestRepository.findById(requestId)
                .orElseThrow(() -> new EntityNotFoundException("Request not found: " + requestId));
        String correctedSpecialtyHint = clean(command.correctedSpecialtyHint());
        String reviewer = clean(command.reviewer());
        String comment = clean(command.comment());
        if (correctedSpecialtyHint == null && command.correctedUrgencyScore() == null && comment == null) {
            throw new IllegalStateException("Triage feedback must include a corrected specialty, corrected urgency, or comment.");
        }
        TriageFeedback feedback = new TriageFeedback();
        feedback.setRequest(request);
        feedback.setOriginalSpecialtyHint(request.getSpecialtyHint());
        feedback.setCorrectedSpecialtyHint(correctedSpecialtyHint);
        feedback.setOriginalUrgencyScore(request.getUrgencyScore());
        feedback.setCorrectedUrgencyScore(command.correctedUrgencyScore());
        feedback.setReviewer(reviewer);
        feedback.setComment(comment);
        feedback.setUsableForTraining(Boolean.TRUE.equals(command.usableForTraining()));
        feedback.setCreatedAt(OffsetDateTime.now());
        return feedbackRepository.save(feedback);
    }

    @Transactional(readOnly = true)
    public List<TriageFeedback> findByRequest(String requestId) {
        if (!requestRepository.existsById(requestId)) {
            throw new EntityNotFoundException("Request not found: " + requestId);
        }
        return feedbackRepository.findByRequest_IdOrderByCreatedAtDesc(requestId);
    }

    @Transactional(readOnly = true)
    public List<TriageFeedback> exportTrainingFeedback() {
        return feedbackRepository.findByUsableForTrainingTrueOrderByCreatedAtAsc();
    }

    private String clean(String value) {
        if (value == null) {
            return null;
        }
        String cleaned = value.trim();
        return cleaned.isEmpty() ? null : cleaned;
    }
}
