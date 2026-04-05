const { getDatabase, saveDatabase } = require('../config/database');

function initializeDatabase() {
  const db = getDatabase();
  
  db.run(`
    CREATE TABLE IF NOT EXISTS servers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      description TEXT,
      category TEXT NOT NULL,
      website TEXT,
      source TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS versions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      server_id INTEGER NOT NULL,
      version TEXT NOT NULL,
      minecraft_version TEXT,
      is_stable BOOLEAN DEFAULT 1,
      release_date DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (server_id) REFERENCES servers(id),
      UNIQUE(server_id, version)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS builds (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      version_id INTEGER NOT NULL,
      build_number TEXT NOT NULL,
      channel TEXT DEFAULT 'stable',
      download_url TEXT NOT NULL,
      file_name TEXT,
      file_size INTEGER,
      sha256 TEXT,
      md5 TEXT,
      build_time DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (version_id) REFERENCES versions(id),
      UNIQUE(version_id, build_number)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS scrape_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      source TEXT NOT NULL,
      status TEXT NOT NULL,
      records_added INTEGER DEFAULT 0,
      records_updated INTEGER DEFAULT 0,
      error_message TEXT,
      duration_ms INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS metadata (
      key TEXT PRIMARY KEY,
      value TEXT,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run('CREATE INDEX IF NOT EXISTS idx_versions_server_id ON versions(server_id)');
  db.run('CREATE INDEX IF NOT EXISTS idx_versions_minecraft ON versions(minecraft_version)');
  db.run('CREATE INDEX IF NOT EXISTS idx_builds_version_id ON builds(version_id)');
  db.run('CREATE INDEX IF NOT EXISTS idx_builds_channel ON builds(channel)');
  db.run('CREATE INDEX IF NOT EXISTS idx_servers_category ON servers(category)');
  db.run('CREATE INDEX IF NOT EXISTS idx_servers_source ON servers(source)');

  saveDatabase();
  console.log('Database initialized successfully');
}

module.exports = { initializeDatabase };
