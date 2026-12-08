package com.pulsaride.dispatch.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.OffsetDateTime;

@Entity
@Table(name = "triage_feedback")
public class TriageFeedback {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "request_id")
    private DispatchRequest request;
    private String originalSpecialtyHint;
    private String correctedSpecialtyHint;
    private int originalUrgencyScore;
    private Integer correctedUrgencyScore;
    private String reviewer;
    @Column(columnDefinition = "TEXT")
    private String comment;
    private boolean usableForTraining;
    private OffsetDateTime createdAt;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public DispatchRequest getRequest() { return request; }
    public void setRequest(DispatchRequest request) { this.request = request; }
    public String getOriginalSpecialtyHint() { return originalSpecialtyHint; }
    public void setOriginalSpecialtyHint(String originalSpecialtyHint) { this.originalSpecialtyHint = originalSpecialtyHint; }
    public String getCorrectedSpecialtyHint() { return correctedSpecialtyHint; }
    public void setCorrectedSpecialtyHint(String correctedSpecialtyHint) { this.correctedSpecialtyHint = correctedSpecialtyHint; }
    public int getOriginalUrgencyScore() { return originalUrgencyScore; }
    public void setOriginalUrgencyScore(int originalUrgencyScore) { this.originalUrgencyScore = originalUrgencyScore; }
    public Integer getCorrectedUrgencyScore() { return correctedUrgencyScore; }
    public void setCorrectedUrgencyScore(Integer correctedUrgencyScore) { this.correctedUrgencyScore = correctedUrgencyScore; }
    public String getReviewer() { return reviewer; }
    public void setReviewer(String reviewer) { this.reviewer = reviewer; }
    public String getComment() { return comment; }
    public void setComment(String comment) { this.comment = comment; }
    public boolean isUsableForTraining() { return usableForTraining; }
    public void setUsableForTraining(boolean usableForTraining) { this.usableForTraining = usableForTraining; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(OffsetDateTime createdAt) { this.createdAt = createdAt; }
}
