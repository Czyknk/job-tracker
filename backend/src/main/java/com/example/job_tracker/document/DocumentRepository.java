package com.example.job_tracker.document;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface DocumentRepository extends JpaRepository<Document, Long>, JpaSpecificationExecutor<Document> {

    // JPQL w stringu: pakiet document nie importuje klas z jobapplication (zależność tylko w jedną stronę).
    @Query("select count(a) from JobApplication a join a.documents d where d.id = :documentId")
    long countApplicationsUsing(@Param("documentId") Long documentId);

    interface UsageRow {
        Long getDocumentId();

        long getApplicationCount();

        // max() skips applications that were not sent yet (no dateApplied)
        LocalDate getLastSentOn();
    }

    @Query("""
            select d.id as documentId, count(a) as applicationCount, max(a.dateApplied) as lastSentOn
            from JobApplication a join a.documents d
            where d.id in :documentIds
            group by d.id
            """)
    List<UsageRow> findUsage(@Param("documentIds") Collection<Long> documentIds);
}
