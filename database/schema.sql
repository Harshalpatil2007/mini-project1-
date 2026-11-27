PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  phone TEXT DEFAULT '',
  address TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS waste_classifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  image_data TEXT NOT NULL,
  item_name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (
    category IN (
      'Organic Waste',
      'Plastic Waste',
      'Paper Waste',
      'Metal Waste',
      'Glass Waste',
      'Electronic Waste'
    )
  ),
  confidence INTEGER NOT NULL CHECK (confidence >= 0 AND confidence <= 100),
  disposal_instructions TEXT NOT NULL,
  recycling_suggestions TEXT NOT NULL,
  reasoning TEXT DEFAULT '',
  classifier_mode TEXT NOT NULL DEFAULT 'gemini-ai' CHECK (classifier_mode IN ('gemini-ai', 'rule-based-demo')),
  estimated_weight_kg REAL NOT NULL DEFAULT 1.0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS collection_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  classification_id INTEGER,
  waste_category TEXT NOT NULL CHECK (
    waste_category IN (
      'Organic Waste',
      'Plastic Waste',
      'Paper Waste',
      'Metal Waste',
      'Glass Waste',
      'Electronic Waste'
    )
  ),
  weight_kg REAL NOT NULL CHECK (weight_kg > 0),
  pickup_address TEXT NOT NULL,
  preferred_date TEXT NOT NULL,
  time_slot TEXT NOT NULL,
  notes TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (
    status IN ('Pending', 'Scheduled', 'In Progress', 'Completed', 'Cancelled')
  ),
  assigned_collector TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (classification_id) REFERENCES waste_classifications(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS contact_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'New' CHECK (status IN ('New', 'Reviewed')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_classifications_user ON waste_classifications(user_id);
CREATE INDEX IF NOT EXISTS idx_requests_user ON collection_requests(user_id);
CREATE INDEX IF NOT EXISTS idx_requests_status ON collection_requests(status);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
