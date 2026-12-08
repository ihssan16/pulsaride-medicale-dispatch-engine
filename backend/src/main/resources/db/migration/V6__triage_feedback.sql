CREATE TABLE triage_feedback (
    id BIGSERIAL PRIMARY KEY,
    request_id VARCHAR(64) NOT NULL,
    original_specialty_hint VARCHAR(80),
    corrected_specialty_hint VARCHAR(80),
    original_urgency_score INTEGER NOT NULL,
    corrected_urgency_score INTEGER,
    reviewer VARCHAR(120),
    comment TEXT,
    usable_for_training BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    CONSTRAINT fk_triage_feedback_request
        FOREIGN KEY (request_id) REFERENCES dispatch_requests(id)
);

CREATE INDEX idx_triage_feedback_request ON triage_feedback(request_id);
CREATE INDEX idx_triage_feedback_training ON triage_feedback(usable_for_training, created_at);
