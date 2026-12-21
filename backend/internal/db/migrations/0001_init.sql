PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS credit_unions (
    id              INTEGER PRIMARY KEY,
    name            TEXT    NOT NULL,
    charter_code    TEXT    NOT NULL UNIQUE,
    founded_year    INTEGER NOT NULL,
    description     TEXT    NOT NULL DEFAULT '',
    hq_address      TEXT    NOT NULL,
    hq_city         TEXT    NOT NULL,
    hq_state        TEXT    NOT NULL,
    hq_zip          TEXT    NOT NULL,
    lat             REAL    NOT NULL,
    lng             REAL    NOT NULL,
    total_assets    INTEGER NOT NULL,   -- em USD
    members_count   INTEGER NOT NULL,
    deposits        INTEGER NOT NULL,
    loans           INTEGER NOT NULL,
    net_worth       INTEGER NOT NULL,
    capital_ratio   REAL    NOT NULL,   -- percentual, ex.: 11.2
    membership_field TEXT   NOT NULL,   -- ex.: 'Community', 'Employer', 'Military'
    website         TEXT    NOT NULL DEFAULT '',
    phone           TEXT    NOT NULL DEFAULT '',
    email           TEXT    NOT NULL DEFAULT '',
    avg_rating      REAL    NOT NULL DEFAULT 0,
    ratings_count   INTEGER NOT NULL DEFAULT 0,
    is_mock         INTEGER NOT NULL DEFAULT 1
);

CREATE INDEX IF NOT EXISTS idx_cu_state        ON credit_unions(hq_state);
CREATE INDEX IF NOT EXISTS idx_cu_city         ON credit_unions(hq_city);
CREATE INDEX IF NOT EXISTS idx_cu_assets       ON credit_unions(total_assets);
CREATE INDEX IF NOT EXISTS idx_cu_rating       ON credit_unions(avg_rating);
CREATE INDEX IF NOT EXISTS idx_cu_membership   ON credit_unions(membership_field);

CREATE TABLE IF NOT EXISTS branches (
    id                INTEGER PRIMARY KEY,
    credit_union_id   INTEGER NOT NULL REFERENCES credit_unions(id) ON DELETE CASCADE,
    name              TEXT    NOT NULL,
    address           TEXT    NOT NULL,
    city              TEXT    NOT NULL,
    state             TEXT    NOT NULL,
    zip               TEXT    NOT NULL,
    lat               REAL    NOT NULL,
    lng               REAL    NOT NULL,
    opening_hours     TEXT    NOT NULL DEFAULT '',
    has_atm           INTEGER NOT NULL DEFAULT 0,
    has_drive_thru    INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_branches_cu    ON branches(credit_union_id);
CREATE INDEX IF NOT EXISTS idx_branches_state ON branches(state);
CREATE INDEX IF NOT EXISTS idx_branches_city  ON branches(city);

CREATE TABLE IF NOT EXISTS products (
    id           INTEGER PRIMARY KEY,
    name         TEXT NOT NULL UNIQUE,
    category     TEXT NOT NULL,   -- checking | savings | card | loan | digital
    description  TEXT NOT NULL DEFAULT '',
    apr_min      REAL,            -- NULL quando não se aplica
    apr_max      REAL,
    fee_info     TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);

CREATE TABLE IF NOT EXISTS credit_union_products (
    credit_union_id INTEGER NOT NULL REFERENCES credit_unions(id) ON DELETE CASCADE,
    product_id      INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    PRIMARY KEY (credit_union_id, product_id)
);

CREATE INDEX IF NOT EXISTS idx_cup_product ON credit_union_products(product_id);

CREATE TABLE IF NOT EXISTS languages (
    code  TEXT PRIMARY KEY,   -- ISO 639-1, ex.: 'es', 'zh', 'vi'
    name  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS credit_union_languages (
    credit_union_id   INTEGER NOT NULL REFERENCES credit_unions(id) ON DELETE CASCADE,
    language_code     TEXT    NOT NULL REFERENCES languages(code) ON DELETE CASCADE,
    bilingual_agents  INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (credit_union_id, language_code)
);

CREATE INDEX IF NOT EXISTS idx_cul_language ON credit_union_languages(language_code);

CREATE TABLE IF NOT EXISTS channels (
    id              INTEGER PRIMARY KEY,
    credit_union_id INTEGER NOT NULL REFERENCES credit_unions(id) ON DELETE CASCADE,
    kind            TEXT    NOT NULL,   -- phone | chat | mobile_app | online_banking | video
    label           TEXT    NOT NULL,
    value           TEXT    NOT NULL,   -- número, URL ou descrição
    hours           TEXT    NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_channels_cu ON channels(credit_union_id);

CREATE TABLE IF NOT EXISTS badges (
    id          INTEGER PRIMARY KEY,
    code        TEXT NOT NULL UNIQUE,
    name        TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS credit_union_badges (
    credit_union_id INTEGER NOT NULL REFERENCES credit_unions(id) ON DELETE CASCADE,
    badge_id        INTEGER NOT NULL REFERENCES badges(id) ON DELETE CASCADE,
    granted_year    INTEGER NOT NULL,
    PRIMARY KEY (credit_union_id, badge_id)
);

CREATE TABLE IF NOT EXISTS reviews (
    id              INTEGER PRIMARY KEY,
    credit_union_id INTEGER NOT NULL REFERENCES credit_unions(id) ON DELETE CASCADE,
    rating          INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment         TEXT    NOT NULL DEFAULT '',
    created_at      TEXT    NOT NULL   -- YYYY-MM-DD
);

CREATE INDEX IF NOT EXISTS idx_reviews_cu ON reviews(credit_union_id);
