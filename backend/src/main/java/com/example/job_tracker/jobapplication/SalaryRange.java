package com.example.job_tracker.jobapplication;

import com.example.job_tracker.jobapplication.model.SalaryBasis;
import com.example.job_tracker.jobapplication.model.SalaryPeriod;
import jakarta.persistence.Embeddable;
import jakarta.persistence.Enumerated;
import jakarta.persistence.EnumType;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.jspecify.annotations.Nullable;

import java.math.BigDecimal;

/**
 * Value object: an immutable salary range.
 * JobApplication sets the column names (@AttributeOverrides).
 */
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Embeddable
public class SalaryRange {

    private @Nullable BigDecimal min;

    private @Nullable BigDecimal max;

    private @Nullable String currency;

    @Enumerated(EnumType.STRING)
    private @Nullable SalaryPeriod period;

    @Enumerated(EnumType.STRING)
    private @Nullable SalaryBasis basis;


    public SalaryRange(@Nullable BigDecimal min, @Nullable BigDecimal max, @Nullable String currency,
                       @Nullable SalaryPeriod period, @Nullable SalaryBasis basis) {
        if (min != null && max != null && min.compareTo(max) > 0) {
            throw new IllegalArgumentException("Minimal wage cannot be greater than maximum wage");
        }
        this.min = min;
        this.max = max;
        this.currency = currency;
        this.period = period;
        this.basis = basis;
    }

}
