package com.example.job_tracker.jobapplication.documents;

import com.example.job_tracker.jobapplication.dto.DocumentApplicationItem;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

/**
 * Where a document was used. It lives next to the application documents, because the document package does not
 * depend on applications.
 */
@RestController
@RequiredArgsConstructor
@Tag(name = "Documents")
public class DocumentApplicationsController {

    private final ApplicationDocumentService service;

    @GetMapping("/api/documents/{documentId}/applications")
    @Operation(summary = "List the applications a document is attached to",
            description = "Sent applications first (latest dateApplied first), then the ones not sent yet. "
                    + "Archived applications are included. 404 for an unknown document.")
    public List<DocumentApplicationItem> list(@PathVariable Long documentId) {
        return service.applicationsUsing(documentId).stream().map(DocumentApplicationItem::from).toList();
    }
}
