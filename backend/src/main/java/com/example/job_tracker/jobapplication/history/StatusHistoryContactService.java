package com.example.job_tracker.jobapplication.history;

import com.example.job_tracker.common.exceptions.ResourceNotFoundException;
import com.example.job_tracker.contact.Contact;
import com.example.job_tracker.contact.ContactRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Manages the people linked to a specific history entry (e.g. who ran the technical interview).
 */
@Service
@RequiredArgsConstructor
public class StatusHistoryContactService {

    private final StatusHistoryRepository statusHistoryRepository;
    private final ContactRepository contactRepository;

    /**
     * Idempotent: adding the same contact again changes nothing.
     */
    @Transactional
    public void attach(Long applicationId, Long entryId, Long contactId) {
        StatusHistory entry = findEntry(applicationId, entryId);
        Contact contact = contactRepository.findById(contactId)
                .orElseThrow(() -> new ResourceNotFoundException("Contact", contactId));
        entry.addContact(contact);
    }

    /**
     * Idempotent: removing a contact that is not on the entry does nothing.
     */
    @Transactional
    public void detach(Long applicationId, Long entryId, Long contactId) {
        findEntry(applicationId, entryId).removeContactById(contactId);
    }

    // The entry must belong to the given application, otherwise 404 (ids of other records are not revealed).
    private StatusHistory findEntry(Long applicationId, Long entryId) {
        return statusHistoryRepository.findByIdAndApplicationId(entryId, applicationId)
                .orElseThrow(() -> new ResourceNotFoundException("StatusHistory entry", entryId));
    }
}
