const BaseScraper = require('./base');
const axios = require('axios');
const logger = require('../utils/logger');

class ArclightScraper extends BaseScraper {
  constructor() {
    super('arclight', 'https://arclight.izzel.io');
    this.githubClient = axios.create({
      baseURL: 'https://api.github.com',
      timeout: 30000,
      headers: {
        'User-Agent': process.env.USER_AGENT || 'MinecraftServerAggregator/1.0.0',
        'Accept': 'application/vnd.github.v3+json'
      }
    });
  }

  async scrape(aggregator) {
    const startTime = Date.now();
    let added = 0;

    try {
      logger.info('[Arclight] Scraping releases from GitHub...');
      
      const releases = await this.fetchGitHubReleases();
      const serverId = this.upsertServer(aggregator);

      for (const release of releases.slice(0, 20)) {
        const version = release.tag_name;
        const versionId = this.upsertVersion(aggregator, serverId, version);

        for (const asset of release.assets || []) {
          if (asset.name.endsWith('.jar')) {
            this.upsertBuild(aggregator, versionId, asset, release);
            added++;
          }
        }
      }

      const duration = Date.now() - startTime;
      this.logScrape(aggregator, 'success', added, 0, null, duration);
      logger.info(`[Arclight] Scraping completed: ${added} records in ${duration}ms`);
    } catch (error) {
      const duration = Date.now() - startTime;
      this.logScrape(aggregator, 'failed', added, 0, error.message, duration);
      logger.error(`[Arclight] Scraping failed:`, error.message);
    }
  }

  async fetchGitHubReleases() {
    const response = await this.githubClient.get('/repos/IzzelAliz/Arclight/releases');
    return response.data || [];
  }

  upsertServer(aggregator) {
    const existing = aggregator.queryOne('SELECT id, source FROM servers WHERE name = ?', ['arclight']);
    
    if (existing) {
      if (!existing.source.includes('arclight')) {
        aggregator.run(`
          UPDATE servers SET source = source || ',arclight', updated_at = CURRENT_TIMESTAMP
          WHERE name = ?
        `, ['arclight']);
      }
      return existing.id;
    }
    
    aggregator.run(`
      INSERT INTO servers (name, display_name, description, category, website, source)
      VALUES (?, ?, ?, ?, ?, ?)
    `, [
      'arclight',
      'Arclight',
      'Arclight is a modded hybrid server for Minecraft',
      'hybrid',
      'https://arclight.izzel.io',
      'arclight'
    ]);
    
    const result = aggregator.queryOne('SELECT id FROM servers WHERE name = ?', ['arclight']);
    return result.id;
  }

  upsertVersion(aggregator, serverId, version) {
    const mcVersion = version.includes('/') ? version.split('/').pop() : version;
    aggregator.run(`
      INSERT INTO versions (server_id, version, minecraft_version, is_stable)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(server_id, version) DO UPDATE SET
        updated_at = CURRENT_TIMESTAMP
    `, [serverId, version, mcVersion, 1]);
    
    const result = aggregator.queryOne('SELECT id FROM versions WHERE server_id = ? AND version = ?', [serverId, version]);
    return result.id;
  }

  upsertBuild(aggregator, versionId, asset, release) {
    aggregator.run(`
      INSERT INTO builds (version_id, build_number, channel, download_url, file_name, build_time)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(version_id, build_number) DO UPDATE SET
        download_url = excluded.download_url,
        updated_at = CURRENT_TIMESTAMP
    `, [
      versionId,
      'latest',
      release.prerelease ? 'experimental' : 'stable',
      asset.browser_download_url,
      asset.name,
      asset.created_at ? new Date(asset.created_at).toISOString() : null
    ]);
  }
}

module.exports = ArclightScraper;
