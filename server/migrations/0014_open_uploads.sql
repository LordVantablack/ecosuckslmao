-- Uploads no longer wait for approval, so anything still waiting goes public, oldest first.
UPDATE resources SET state = 'live', seq = n.seq FROM (
  SELECT id, (SELECT COALESCE(MAX(seq), 0) FROM resources) + ROW_NUMBER() OVER (ORDER BY created_at, id) AS seq FROM resources WHERE state = 'waiting'
) AS n WHERE n.id = resources.id;
UPDATE resources SET state = 'removed' WHERE state = 'rejected';
