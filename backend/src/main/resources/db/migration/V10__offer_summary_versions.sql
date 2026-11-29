-- Summary versions: the language they are written in, a manual edit, and the one the user picked (pinned).
-- Every summary so far came from the Polish-only prompt, so existing rows are Polish.
ALTER TABLE offer_summary ADD COLUMN language VARCHAR(35);
UPDATE offer_summary SET language = 'pl';
ALTER TABLE offer_summary ALTER COLUMN language SET NOT NULL;

ALTER TABLE offer_summary ADD COLUMN edited_at TIMESTAMPTZ;
ALTER TABLE offer_summary ADD COLUMN pinned BOOLEAN NOT NULL DEFAULT false;

-- At most one pinned summary per application
CREATE UNIQUE INDEX uq_offer_summary_pinned ON offer_summary (application_id) WHERE pinned;
