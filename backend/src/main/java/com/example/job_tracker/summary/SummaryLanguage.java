package com.example.job_tracker.summary;

import com.example.job_tracker.common.exceptions.BadRequestException;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * The language a summary is written in.
 *
 * @param tag  normalized BCP 47 tag, e.g. "pl" or "pt-BR"; stored on the summary
 * @param name English name for the prompt, e.g. "Polish" or "Portuguese (Brazil)"
 */
record SummaryLanguage(String tag, String name) {

    // A language subtag (2-3 letters) and optional region, script or variant subtags
    private static final Pattern TAG = Pattern.compile("[A-Za-z]{2,3}(-[A-Za-z0-9]{1,8})*");

    /** Accepts a well-formed tag of a language Java knows by name; anything else is a 400. */
    static SummaryLanguage parse(String value) {
        String candidate = value.strip();
        if (TAG.matcher(candidate).matches()) {
            Locale locale = Locale.forLanguageTag(candidate);
            String language = locale.getLanguage();
            // For an unknown language Java returns the code itself as its display name
            if (!language.isEmpty() && !locale.getDisplayLanguage(Locale.ENGLISH).equalsIgnoreCase(language)) {
                return new SummaryLanguage(locale.toLanguageTag(), locale.getDisplayName(Locale.ENGLISH));
            }
        }
        throw new BadRequestException(
                "Unknown language '" + candidate + "': expected a BCP 47 language tag such as pl, en or de");
    }

    /** The language part only ("pt" for "pt-BR"). */
    String languageCode() {
        return Locale.forLanguageTag(tag).getLanguage();
    }
}
