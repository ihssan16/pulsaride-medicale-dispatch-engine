package com.pulsaride.dispatch.api;

import com.pulsaride.dispatch.domain.TriageFeedback;
import java.time.OffsetDateTime;

public record TriageFeedbackResponse(
        Long id,
        String requestId,
        String patientText,
        String originalSpecialtyHint,
        String correctedSpecialtyHint,
        int originalUrgencyScore,
        Integer correctedUrgencyScore,
        String reviewer,
        String comment,
        boolean usableForTraining,
        OffsetDateTime createdAt
) {
    public static TriageFeedbackResponse from(TriageFeedback feedback) {
        return new TriageFeedbackResponse(
                feedback.getId(),
                feedback.getRequest().getId(),
                feedback.getRequest().getPatientText(),
                feedback.getOriginalSpecialtyHint(),
                feedback.getCorrectedSpecialtyHint(),
                feedback.getOriginalUrgencyScore(),
                feedback.getCorrectedUrgencyScore(),
                feedback.getReviewer(),
                feedback.getComment(),
                feedback.isUsableForTraining(),
                feedback.getCreatedAt()
        );
    }
}
