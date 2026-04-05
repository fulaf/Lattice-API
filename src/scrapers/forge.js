const BaseScraper = require('./base');
const cheerio = require('cheerio');
const logger = require('../utils/logger');

class ForgeScraper extends BaseScraper {
  constructor() {
    super('forge', 'https://files.minecraftforge.net/net/minecraftforge/forge/');
  }

  async scrape(aggregator) {
    const startTime = Date.now();
    let added = 0;

    try {
      logger.info('[Forge] Scraping...');
      
      const html = await this.fetch('');
      const $ = cheerio.load(html);
      
      const serverId = this.upsertServer(aggregator);
      
      const versionLinks = [];
      $('a').each((i, el) => {
        const href = $(el).attr('href');
        const text = $(el).text().trim();
        if (href && text && /^\d+\.\d+/.test(text)) {
          versionLinks.push({ version: text, href });
        }
      });

      const uniqueVersions = [...new Set(versionLinks.map(v => v.version))].slice(0, 30);

      for (const version of uniqueVersions) {
        const versionId = this.upsertVersion(aggregator, serverId, version);
        
        const downloadUrl = `https://maven.minecraftforge.net/net/minecraftforge/forge/${version}/forge-${version}-installer.jar`;
        this.upsertBuild(aggregator, versionId, 'latest', downloadUrl, `forge-${version}-installer.jar`);
        added++;
      }

      const duration = Date.now() - startTime;
      this.logScrape(aggregator, 'success', added, 0, null, duration);
      logger.info(`[Forge] Scraping completed: ${added} records in ${duration}ms`);
    } catch (error) {
      const duration = Date.now() - startTime;
      this.logScrape(aggregator, 'failed', added, 0, error.message, duration);
      logger.error(`[Forge] Scraping failed:`, error.message);
    }
  }

  upsertServer(aggregator) {
    const existing = aggregator.queryOne('SELECT id, source FROM servers WHERE name = ?', ['forge']);
    
    if (existing) {
      if (!existing.source.includes('forge')) {
        aggregator.run(`
          UPDATE servers SET source = source || ',forge', updated_at = CURRENT_TIMESTAMP
          WHERE name = ?
        `, ['forge']);
      }
      return existing.id;
    }
    
    aggregator.run(`
      INSERT INTO servers (name, display_name, description, category, website, source)
      VALUES (?, ?, ?, ?, ?, ?)
    `, [
      'forge',
      'Minecraft Forge',
      'Minecraft Forge is a modding API for Minecraft',
      'modded',
      'https://files.minecraftforge.net',
      'forge'
    ]);
    
    const result = aggregator.queryOne('SELECT id FROM servers WHERE name = ?', ['forge']);
    return result.id;
  }

  upsertVersion(aggregator, serverId, version) {
    const minecraftVersion = version.split('-')[0];
    
    aggregator.run(`
      INSERT INTO versions (server_id, version, minecraft_version, is_stable)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(server_id, version) DO UPDATE SET
        updated_at = CURRENT_TIMESTAMP
    `, [serverId, version, minecraftVersion, 1]);
    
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

module.exports = ForgeScraper;
