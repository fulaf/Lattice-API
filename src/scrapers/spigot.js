const BaseScraper = require('./base');
const logger = require('../utils/logger');

class SpigotScraper extends BaseScraper {
  constructor() {
    super('spigot', 'https://hub.spigotmc.org/jenkins/');
  }

  async scrape(aggregator) {
    const startTime = Date.now();
    let added = 0;

    try {
      logger.info('[Spigot] Scraping...');
      
      const serverId = this.upsertServer(aggregator, 'spigot', 'Spigot');
      const craftbukkitId = this.upsertServer(aggregator, 'craftbukkit', 'CraftBukkit');
      
      const versions = ['1.21.4', '1.21.3', '1.21.1', '1.20.6', '1.20.4', '1.20.2', '1.20.1', '1.19.4', '1.19.3', '1.19.2', '1.18.2', '1.17.1', '1.16.5', '1.12.2', '1.8.8'];

      for (const version of versions) {
        const spigotVersionId = this.upsertVersion(aggregator, serverId, version);
        const craftbukkitVersionId = this.upsertVersion(aggregator, craftbukkitId, version);
        
        const spigotUrl = `https://hub.spigotmc.org/jenkins/job/BuildTools/lastSuccessfulBuild/artifact/target/BuildTools.jar`;
        const craftbukkitUrl = spigotUrl;
        
        this.upsertBuild(aggregator, spigotVersionId, 'latest', spigotUrl, `spigot-${version}.jar`);
        this.upsertBuild(aggregator, craftbukkitVersionId, 'latest', craftbukkitUrl, `craftbukkit-${version}.jar`);
        added += 2;
      }

      const duration = Date.now() - startTime;
      this.logScrape(aggregator, 'success', added, 0, null, duration);
      logger.info(`[Spigot] Scraping completed: ${added} records in ${duration}ms`);
    } catch (error) {
      const duration = Date.now() - startTime;
      this.logScrape(aggregator, 'failed', added, 0, error.message, duration);
      logger.error(`[Spigot] Scraping failed:`, error.message);
    }
  }

  upsertServer(aggregator, name, displayName) {
    const existing = aggregator.queryOne('SELECT id, source FROM servers WHERE name = ?', [name]);
    
    if (existing) {
      if (!existing.source.includes('spigot')) {
        aggregator.run(`
          UPDATE servers SET source = source || ',spigot', updated_at = CURRENT_TIMESTAMP
          WHERE name = ?
        `, [name]);
      }
      return existing.id;
    }
    
    aggregator.run(`
      INSERT INTO servers (name, display_name, description, category, website, source)
      VALUES (?, ?, ?, ?, ?, ?)
    `, [
      name,
      displayName,
      `${displayName} server (built with BuildTools)`,
      'vanilla',
      'https://spigotmc.org',
      'spigot'
    ]);
    
    const result = aggregator.queryOne('SELECT id FROM servers WHERE name = ?', [name]);
    return result.id;
  }

  upsertVersion(aggregator, serverId, version) {
    aggregator.run(`
      INSERT INTO versions (server_id, version, minecraft_version, is_stable)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(server_id, version) DO UPDATE SET
        updated_at = CURRENT_TIMESTAMP
    `, [serverId, version, version, 1]);
    
    const result = aggregator.queryOne('SELECT id FROM versions WHERE server_id = ? AND version = ?', [serverId, version]);
    return result.id;
  }

  upsertBuild(aggregator, versionId, buildNumber, downloadUrl, fileName) {
    aggregator.run(`
      INSERT INTO builds (version_id, build_number, channel, download_url, file_name)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(version_id, build_number) DO UPDATE SET
        download_url = excluded.download_url,
        updated_at = CURRENT_TIMESTAMP
    `, [versionId, buildNumber, 'stable', downloadUrl, fileName]);
  }
}

module.exports = SpigotScraper;
