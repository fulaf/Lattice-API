const BaseScraper = require('./base');
const logger = require('../utils/logger');

class FabricScraper extends BaseScraper {
  constructor() {
    super('fabric', 'https://meta.fabricmc.net/v2');
  }

  async scrape(aggregator) {
    const startTime = Date.now();
    let added = 0;

    try {
      logger.info('[Fabric] Scraping versions...');
      
      const versionsData = await this.fetch('/versions');
      const gameVersions = versionsData.game || [];
      const loaderVersions = versionsData.loader || [];
      const installerVersions = versionsData.installer || [];

      const serverId = this.upsertServer(aggregator);
      const latestLoader = loaderVersions[0]?.version || 'latest';
      const latestInstaller = installerVersions[0]?.version || 'latest';

      for (const gameVersion of gameVersions.slice(0, 50)) {
        const versionId = this.upsertVersion(aggregator, serverId, gameVersion.version);
        
        const downloadUrl = `https://meta.fabricmc.net/v2/versions/loader/${gameVersion.version}/${latestLoader}/${latestInstaller}/server/jar`;
        
        this.upsertBuild(aggregator, versionId, latestLoader, downloadUrl, gameVersion);
        added++;
      }

      const duration = Date.now() - startTime;
      this.logScrape(aggregator, 'success', added, 0, null, duration);
      logger.info(`[Fabric] Scraping completed: ${added} records in ${duration}ms`);
    } catch (error) {
      const duration = Date.now() - startTime;
      this.logScrape(aggregator, 'failed', added, 0, error.message, duration);
      logger.error(`[Fabric] Scraping failed:`, error.message);
    }
  }

  upsertServer(aggregator) {
    const existing = aggregator.queryOne('SELECT id, source FROM servers WHERE name = ?', ['fabric']);
    
    if (existing) {
      if (!existing.source.includes('fabric')) {
        aggregator.run(`
          UPDATE servers SET source = source || ',fabric', updated_at = CURRENT_TIMESTAMP
          WHERE name = ?
        `, ['fabric']);
      }
      return existing.id;
    }
    
    aggregator.run(`
      INSERT INTO servers (name, display_name, description, category, website, source)
      VALUES (?, ?, ?, ?, ?, ?)
    `, [
      'fabric',
      'Fabric',
      'Fabric is a modular, lightweight mod loader for Minecraft',
      'modded',
      'https://fabricmc.net',
      'fabric'
    ]);
    
    const result = aggregator.queryOne('SELECT id FROM servers WHERE name = ?', ['fabric']);
    return result.id;
  }

  upsertVersion(aggregator, serverId, version) {
    const isStable = !version.includes('w') && !version.includes('pre');
    
    aggregator.run(`
      INSERT INTO versions (server_id, version, minecraft_version, is_stable)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(server_id, version) DO UPDATE SET
        updated_at = CURRENT_TIMESTAMP
    `, [serverId, version, version, isStable ? 1 : 0]);
    
    const result = aggregator.queryOne('SELECT id FROM versions WHERE server_id = ? AND version = ?', [serverId, version]);
    return result.id;
  }

  upsertBuild(aggregator, versionId, loaderVersion, downloadUrl, gameVersion) {
    const isStable = !gameVersion.version.includes('w') && !gameVersion.version.includes('pre');
    
    aggregator.run(`
      INSERT INTO builds (version_id, build_number, channel, download_url, file_name, build_time)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(version_id, build_number) DO UPDATE SET
        download_url = excluded.download_url,
        updated_at = CURRENT_TIMESTAMP
    `, [
      versionId,
      loaderVersion,
      isStable ? 'stable' : 'experimental',
      downloadUrl,
      `fabric-server-${gameVersion.version}-${loaderVersion}.jar`,
      gameVersion.stable ? new Date().toISOString() : null
    ]);
  }
}

module.exports = FabricScraper;
