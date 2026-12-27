-- People's own evals and reminders by date, so the ones due soon are quick to find every five minutes.
CREATE INDEX items_due ON items(body ->> 'date') WHERE kind = 'eval' AND body != '';
