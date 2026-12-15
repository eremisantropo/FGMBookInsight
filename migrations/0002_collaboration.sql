CREATE TABLE IF NOT EXISTS fgm_collaborators (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, token_hash TEXT NOT NULL UNIQUE,
 created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, revoked TEXT
);
CREATE TABLE IF NOT EXISTS fgm_proposals (
 id INTEGER PRIMARY KEY AUTOINCREMENT, book_id TEXT NOT NULL REFERENCES books(id),
 contributor_id TEXT REFERENCES fgm_collaborators(id), text TEXT NOT NULL, source TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
 created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, reviewed TEXT
);
CREATE INDEX IF NOT EXISTS fgm_proposals_queue ON fgm_proposals(status,id);
CREATE TABLE IF NOT EXISTS fgm_revisions (
 proposal_id INTEGER PRIMARY KEY REFERENCES fgm_proposals(id),
 book_id TEXT NOT NULL REFERENCES books(id), text TEXT NOT NULL, source TEXT NOT NULL,
 published TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS fgm_revisions_book ON fgm_revisions(book_id,proposal_id DESC);
CREATE TRIGGER IF NOT EXISTS fgm_publish_revision AFTER UPDATE OF status ON fgm_proposals
 WHEN OLD.status='pending' AND NEW.status='approved'
 BEGIN
   INSERT INTO fgm_revisions(proposal_id,book_id,text,source)
   VALUES(NEW.id,NEW.book_id,NEW.text,NEW.source);
 END;
