package com.pulsaride.dispatch.api;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;

public record TriageFeedbackRequest(
        @Size(max = 80) String correctedSpecialtyHint,
        @Min(0) @Max(3) Integer correctedUrgencyScore,
        @Size(max = 120) String reviewer,
        @Size(max = 2000) String comment,
        Boolean usableForTraining
) {
}
