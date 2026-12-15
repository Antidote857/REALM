import Database from 'better-sqlite3'

const db = new Database('realm.db')

db.pragma('journal_mode = WAL')
db.pragma('foreign_keys = ON')

db.exec(`
  CREATE TABLE IF NOT EXISTS conversations (
    id TEXT PRIMARY KEY,
    context_key TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    conversation_id TEXT NOT NULL,
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at TEXT NOT NULL,

    FOREIGN KEY (conversation_id)
      REFERENCES conversations(id)
      ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT NOT NULL UNIQUE,
    display_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    bio TEXT NOT NULL DEFAULT '',
    avatar TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL,

    FOREIGN KEY (user_id)
      REFERENCES users(id)
      ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS worlds (
    id TEXT PRIMARY KEY,
    owner_id TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT 'Community',
    visibility TEXT NOT NULL DEFAULT 'public',
    featured INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,

    FOREIGN KEY (owner_id)
      REFERENCES users(id)
      ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS world_members (
    world_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'member',
    joined_at TEXT NOT NULL,

    PRIMARY KEY (world_id, user_id),

    FOREIGN KEY (world_id)
      REFERENCES worlds(id)
      ON DELETE CASCADE,

    FOREIGN KEY (user_id)
      REFERENCES users(id)
      ON DELETE CASCADE
  );
  CREATE TABLE IF NOT EXISTS creations (
    id TEXT PRIMARY KEY,
    world_id TEXT NOT NULL,
    creator_id TEXT,
    slug TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    excerpt TEXT NOT NULL DEFAULT '',
    content TEXT NOT NULL DEFAULT '',
    likes INTEGER NOT NULL DEFAULT 0,
    comments INTEGER NOT NULL DEFAULT 0,
    visibility TEXT NOT NULL DEFAULT 'public',
    featured INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,

    FOREIGN KEY (world_id)
      REFERENCES worlds(id)
      ON DELETE CASCADE,

    FOREIGN KEY (creator_id)
      REFERENCES users(id)
      ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS creation_topics (
    creation_id TEXT NOT NULL,
    topic TEXT NOT NULL,

    PRIMARY KEY (creation_id, topic),

    FOREIGN KEY (creation_id)
      REFERENCES creations(id)
      ON DELETE CASCADE
  );

`)

const conversationColumns = db
  .prepare(`PRAGMA table_info(conversations)`)
  .all()

const hasContextKey = conversationColumns.some(
  (column) => column.name === 'context_key'
)

if (!hasContextKey) {
  db.exec(`
    ALTER TABLE conversations
    ADD COLUMN context_key TEXT NOT NULL DEFAULT 'global'
  `)

  console.log(
    'REALM database migration: added conversations.context_key'
  )
}

const hasConversationUserId = conversationColumns.some(
  (column) => column.name === 'user_id'
)

if (!hasConversationUserId) {
  db.exec(`
    ALTER TABLE conversations
    ADD COLUMN user_id TEXT
    REFERENCES users(id)
    ON DELETE CASCADE
  `)

  console.log(
    'REALM database migration: added conversations.user_id'
  )
}

export default db