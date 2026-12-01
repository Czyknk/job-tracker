package com.example.job_tracker.jobapplication;

import com.example.job_tracker.jobapplication.dto.DuplicateCandidate.Reason;
import com.example.job_tracker.jobapplication.dto.DuplicateCandidate;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Finds applications that may be the offer being added (A6). Only a hint for the UI: it never blocks a save.
 * Archived and finished applications count too: applying again to an old offer is what the hint should catch.
 */
@Service
@RequiredArgsConstructor
public class ApplicationDuplicateService {

    static final int LIMIT = 5;

    private final JobApplicationRepository applicationRepository;

    @Transactional(readOnly = true)
    public List<DuplicateCandidate> find(@Nullable String offerUrl, @Nullable Long companyId,
                                         @Nullable String position) {
        // Keyed by id: an application matching both ways is listed once, under its URL match
        Map<Long, DuplicateCandidate> found = new LinkedHashMap<>();

        OfferUrls.key(offerUrl).ifPresent(key -> applicationRepository
                // The LIKE narrows the candidates in the database; the exact key comparison then drops lookalikes
                // such as /view/1234 for /view/123
                .findByOfferUrlContaining(likePattern(key)).stream()
                .filter(candidate -> OfferUrls.key(candidate.getOfferUrl()).filter(key::equals).isPresent())
                .sorted(newestFirst())
                .forEach(candidate -> found.putIfAbsent(candidate.getId(),
                        DuplicateCandidate.from(candidate, Reason.SAME_URL))));

        Optional<String> title = normalizedTitle(position);
        if (companyId != null && title.isPresent()) {
            applicationRepository.findWithCompanyByCompanyId(companyId).stream()
                    .filter(candidate -> normalizedTitle(candidate.getPosition()).equals(title))
                    .sorted(newestFirst())
                    .forEach(candidate -> found.putIfAbsent(candidate.getId(),
                            DuplicateCandidate.from(candidate, Reason.SAME_COMPANY_POSITION)));
        }

        return found.values().stream().limit(LIMIT).toList();
    }

    // "  Java   Developer " and "java developer" are the same title
    private static Optional<String> normalizedTitle(@Nullable String position) {
        if (position == null || position.isBlank()) {
            return Optional.empty();
        }
        return Optional.of(position.trim().replaceAll("\\s+", " ").toLowerCase(Locale.ROOT));
    }

    // LIKE wildcards in the key itself (an underscore in a URL path is common) must match literally
    private static String likePattern(String key) {
        String escaped = key.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
        return "%" + escaped + "%";
    }

    private static Comparator<JobApplication> newestFirst() {
        return Comparator.comparing(JobApplication::getDateFound, Comparator.nullsLast(Comparator.reverseOrder()))
                .thenComparing(JobApplication::getId, Comparator.reverseOrder());
    }
}
