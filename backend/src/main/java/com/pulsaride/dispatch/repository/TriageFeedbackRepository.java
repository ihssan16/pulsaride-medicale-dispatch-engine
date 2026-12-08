package com.pulsaride.dispatch.repository;

import com.pulsaride.dispatch.domain.TriageFeedback;
import java.util.List;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TriageFeedbackRepository extends JpaRepository<TriageFeedback, Long> {
    @EntityGraph(attributePaths = "request")
    List<TriageFeedback> findByRequest_IdOrderByCreatedAtDesc(String requestId);

    @EntityGraph(attributePaths = "request")
    List<TriageFeedback> findByUsableForTrainingTrueOrderByCreatedAtAsc();
}
