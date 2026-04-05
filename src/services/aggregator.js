const PaperMCScraper = require('../scrapers/papermc');
const PurpurMCScraper = require('../scrapers/purpurmc');
const FabricScraper = require('../scrapers/fabric');
const MohistMCScraper = require('../scrapers/mohistmc');
const ForgeScraper = require('../scrapers/forge');
const SpigotScraper = require('../scrapers/spigot');
const MSLMCScraper = require('../scrapers/mslmc');
const ArclightScraper = require('../scrapers/arclight');
const MCZBCScraper = require('../scrapers/mczbc');
const FastMirrorScraper = require('../scrapers/fastmirror');
const logger = require('../utils/logger');
const { getDatabase, saveDatabase } = require('../config/database');

class AggregatorService {
  constructor() {
    this.scrapers = [
      new PaperMCScraper(),
      new PurpurMCScraper(),
      new FabricScraper(),
      new MohistMCScraper(),
      new ForgeScraper(),
      new SpigotScraper(),
      new MSLMCScraper(),
      new ArclightScraper(),
      new MCZBCScraper(),
      new FastMirrorScraper()
    ];
  }

  query(sql, params = []) {
    const db = getDatabase();
    try {
      const stmt = db.prepare(sql);
      stmt.bind(params);
      const results = [];
      while (stmt.step()) {
        results.push(stmt.getAsObject());
      }
      stmt.free();
      return results;
    } catch (error) {
      logger.error(`Query error: ${sql}`, error.message);
      throw error;
    }
  }

  queryOne(sql, params = []) {
    const results = this.query(sql, params);
    return results[0] || null;
  }

  run(sql, params = []) {
    const db = getDatabase();
    try {
      db.run(sql, params);
      saveDatabase();
    } catch (error) {
      logger.error(`Run error: ${sql}`, error.message);
      throw error;
    }
  }

  getLastScrapeDate() {
    const result = this.queryOne("SELECT value FROM metadata WHERE key = 'last_scrape_date'");
    return result?.value || null;
  }

  setLastScrapeDate(date) {
    this.run(`
      INSERT INTO metadata (key, value, updated_at)
      VALUES ('last_scrape_date', ?, CURRENT_TIMESTAMP)
      ON CONFLICT(key) DO UPDATE SET
        value = excluded.value,
        updated_at = CURRENT_TIMESTAMP
    `, [date]);
  }

  shouldScrapeToday() {
    const lastScrape = this.getLastScrapeDate();
    const today = new Date().toISOString().split('T')[0];
    return lastScrape !== today;
  }

  async scrapeAll(force = false) {
    if (!force && !this.shouldScrapeToday()) {
      logger.info('Already scraped today, skipping...');
      return { skipped: true, message: 'Already scraped today' };
    }

    const today = new Date().toISOString().split('T')[0];
    logger.info(`Starting full scrape for ${today}...`);
    
    for (const scraper of this.scrapers) {
      try {
        await scraper.scrape(this);
      } catch (error) {
        logger.error(`Scraper ${scraper.name} failed:`, error.message);
      }
    }
    
    this.setLastScrapeDate(today);
    saveDatabase();
    logger.info('Full scrape completed');
    return { skipped: false, date: today };
  }

  async scrapeSource(sourceName, force = false) {
    if (!force && !this.shouldScrapeToday()) {
      logger.info('Already scraped today, skipping...');
      return { skipped: true, message: 'Already scraped today' };
    }

    const scraper = this.scrapers.find(s => s.name === sourceName);
    if (!scraper) {
      throw new Error(`Unknown source: ${sourceName}`);
    }
    await scraper.scrape(this);
    saveDatabase();
    return { skipped: false, source: sourceName };
  }

  getServers(options = {}) {
    const { category, source, page = 1, limit = 20, search } = options;
    let query = `
      SELECT s.*, 
        COUNT(DISTINCT v.id) as version_count,
        MAX(v.version) as latest_version
      FROM servers s
      LEFT JOIN versions v ON s.id = v.server_id
      WHERE 1=1
    `;
    const params = [];

    if (category) {
      query += ' AND s.category = ?';
      params.push(category);
    }
    if (source) {
      query += ' AND s.source = ?';
      params.push(source);
    }
    if (search) {
      query += ' AND (s.name LIKE ? OR s.display_name LIKE ?)';
      params.push(`%${search}%`, `%${search}%`);
    }

    query += ' GROUP BY s.id ORDER BY s.name';
    
    const offset = (page - 1) * limit;
    query += ' LIMIT ? OFFSET ?';
    params.push(limit, offset);

    return this.query(query, params);
  }

  getServerByName(name) {
    const server = this.queryOne(`
      SELECT s.*, 
        COUNT(DISTINCT v.id) as version_count,
        MAX(v.version) as latest_version
      FROM servers s
      LEFT JOIN versions v ON s.id = v.server_id
      WHERE s.name = ?
      GROUP BY s.id
    `, [name]);

    if (!server) return null;

    server.versions = this.query(`
      SELECT v.*, COUNT(b.id) as build_count
      FROM versions v
      LEFT JOIN builds b ON v.id = b.version_id
      WHERE v.server_id = ?
      GROUP BY v.id
      ORDER BY v.version DESC
    `, [server.id]);

    return server;
  }

  getVersions(options = {}) {
    const { minecraftVersion, serverId, stable = true, page = 1, limit = 50 } = options;
    let query = `
      SELECT v.*, s.name as server_name, s.display_name as server_display_name,
        COUNT(b.id) as build_count
      FROM versions v
      JOIN servers s ON v.server_id = s.id
      LEFT JOIN builds b ON v.id = b.version_id
      WHERE 1=1
    `;
    const params = [];

    if (minecraftVersion) {
      query += ' AND v.minecraft_version = ?';
      params.push(minecraftVersion);
    }
    if (serverId) {
      query += ' AND v.server_id = ?';
      params.push(serverId);
    }
    if (stable) {
      query += ' AND v.is_stable = 1';
    }

    query += ' GROUP BY v.id ORDER BY v.version DESC';
    
    const offset = (page - 1) * limit;
    query += ' LIMIT ? OFFSET ?';
    params.push(limit, offset);

    return this.query(query, params);
  }

  getBuilds(serverName, version, options = {}) {
    const { channel, page = 1, limit = 20 } = options;
    let query = `
      SELECT b.*, v.version, s.name as server_name
      FROM builds b
      JOIN versions v ON b.version_id = v.id
      JOIN servers s ON v.server_id = s.id
      WHERE s.name = ? AND v.version = ?
    `;
    const params = [serverName, version];

    if (channel) {
      query += ' AND b.channel = ?';
      params.push(channel);
    }

    query += ' ORDER BY b.build_time DESC';
    
    const offset = (page - 1) * limit;
    query += ' LIMIT ? OFFSET ?';
    params.push(limit, offset);

    return this.query(query, params);
  }

  getLatestBuild(serverName, version) {
    return this.queryOne(`
      SELECT b.*, v.version, s.name as server_name, s.display_name as server_display_name
      FROM builds b
      JOIN versions v ON b.version_id = v.id
      JOIN servers s ON v.server_id = s.id
      WHERE s.name = ? AND v.version = ? AND b.channel = 'stable'
      ORDER BY b.build_time DESC
      LIMIT 1
    `, [serverName, version]);
  }

  getDownloadUrl(serverName, version, buildNumber) {
    return this.queryOne(`
      SELECT b.download_url, b.file_name, b.sha256, b.md5
      FROM builds b
      JOIN versions v ON b.version_id = v.id
      JOIN servers s ON v.server_id = s.id
      WHERE s.name = ? AND v.version = ? AND b.build_number = ?
    `, [serverName, version, buildNumber]);
  }

  getCategories() {
    return this.query(`
      SELECT DISTINCT category, COUNT(*) as count
      FROM servers
      GROUP BY category
      ORDER BY category
    `);
  }

  getSources() {
    return this.query(`
      SELECT DISTINCT source, COUNT(*) as count
      FROM servers
      GROUP BY source
      ORDER BY source
    `);
  }

  getMirrors(options = {}) {
    const { category, search } = options;
    let query = `
      SELECT 
        s.name,
        GROUP_CONCAT(DISTINCT s.source) as sources,
        GROUP_CONCAT(DISTINCT s.display_name) as display_names,
        MAX(s.category) as category,
        COUNT(DISTINCT v.id) as version_count,
        MAX(v.version) as latest_version
      FROM servers s
      LEFT JOIN versions v ON s.id = v.server_id
      WHERE 1=1
    `;
    const params = [];

    if (category) {
      query += ' AND s.category = ?';
      params.push(category);
    }
    if (search) {
      query += ' AND (s.name LIKE ? OR s.display_name LIKE ?)';
      params.push(`%${search}%`, `%${search}%`);
    }

    query += ' GROUP BY s.name ORDER BY s.name';
    
    return this.query(query, params);
  }

  getBuildsFromAllSources(serverName, version) {
    const results = this.query(`
      SELECT 
        b.*,
        v.version,
        s.name as server_name,
        s.source,
        s.display_name as source_display
      FROM builds b
      JOIN versions v ON b.version_id = v.id
      JOIN servers s ON v.server_id = s.id
      WHERE s.name = ? AND v.version = ?
      ORDER BY 
        CASE s.source
          WHEN 'papermc' THEN 1
          WHEN 'purpurmc' THEN 2
          WHEN 'fabric' THEN 3
          WHEN 'forge' THEN 4
          WHEN 'fastmirror' THEN 5
          WHEN 'mslmc' THEN 6
          WHEN 'mczbc' THEN 7
          WHEN 'arclight' THEN 8
          ELSE 9
        END,
        b.build_time DESC
    `, [serverName, version]);
    
    return results;
  }

  getDownloadUrls(serverName, version) {
    const builds = this.getBuildsFromAllSources(serverName, version);
    return builds.map(b => ({
      source: b.source,
      build_number: b.build_number,
      download_url: b.download_url,
      file_name: b.file_name,
      sha256: b.sha256,
      md5: b.md5,
      build_time: b.build_time
    }));
  }

  getStats() {
    const servers = this.queryOne('SELECT COUNT(*) as count FROM servers');
    const versions = this.queryOne('SELECT COUNT(*) as count FROM versions');
    const builds = this.queryOne('SELECT COUNT(*) as count FROM builds');
    const lastScrape = this.queryOne('SELECT * FROM scrape_logs ORDER BY created_at DESC LIMIT 1');
    const lastScrapeDate = this.getLastScrapeDate();

    return {
      servers: servers?.count || 0,
      versions: versions?.count || 0,
      builds: builds?.count || 0,
      lastScrapeDate: lastScrapeDate,
      lastScrape: lastScrape || null
    };
  }

  getScrapeLogs(limit = 10) {
    return this.query('SELECT * FROM scrape_logs ORDER BY created_at DESC LIMIT ?', [limit]);
  }
}

module.exports = AggregatorService;
