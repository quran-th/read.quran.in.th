-- The reader's lists, per quran-learn account id (quran-learn owns sign-in; it only tells us who is asking).
-- Each row keeps the item as the client's JSON (validated in server/api/account/reader), plus `at` for
-- newest-wins merges and trimming.
CREATE TABLE reader_bookmarks (
  user_id TEXT NOT NULL,
  key TEXT NOT NULL,
  data TEXT NOT NULL,
  at INTEGER NOT NULL,
  PRIMARY KEY (user_id, key)
);

CREATE TABLE reader_recent (
  user_id TEXT NOT NULL,
  key TEXT NOT NULL,
  data TEXT NOT NULL,
  at INTEGER NOT NULL,
  PRIMARY KEY (user_id, key)
);

CREATE TABLE reader_memorise (
  user_id TEXT NOT NULL,
  page INTEGER NOT NULL,
  data TEXT NOT NULL,
  at INTEGER NOT NULL,
  PRIMARY KEY (user_id, page)
);
