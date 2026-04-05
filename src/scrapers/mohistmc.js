const BaseScraper = require('./base');
const cheerio = require('cheerio');
const logger = require('../utils/logger');

class MohistMCScraper extends BaseScraper {
  constructor() {
    super('mohistmc', 'https://mohistmc.com/builds-raw/');
  }

  async scrape(aggregator) {
    const startTime = Date.now();
    let added = 0;

    try {
      logger.info('[MohistMC] Scraping...');
      
      const html = await this.fetch('');
      const $ = cheerio.load(html);
      const directories = [];

      $('a').each((i, el) => {
        const href = $(el).attr('href');
        if (href && href.endsWith('/') && href !== '../') {
          directories.push(href);
        }
      });

      for (const dir of directories) {
        const parts = dir.replace('/', '').split('-');
        if (parts.length >= 2) {
          const projectName = parts[0];
          const version = parts.slice(1).join('-');
          
          const serverId = this.upsertServer(aggregator, projectName);
          const versionId = this.upsertVersion(aggregator, serverId, version);

          try {
            const buildHtml = await this.fetch(dir);
            const build$ = cheerio.load(buildHtml);
            
            build$('a').each((i, el) => {
              const buildHref = build$(el).attr('href');
              if (buildHref && buildHref.endsWith('.jar')) {
                const downloadUrl = `${this.baseUrl}${dir}${buildHref}`;
                this.upsertBuild(aggregator, versionId, buildHref, downloadUrl);
                added++;
              }
            });
          } catch (err) {
            logger.warn(`[MohistMC] Failed to fetch builds for ${dir}: ${err.message}`);
          }
        }
      }

      const duration = Date.now() - startTime;
      this.logScrape(aggregator, 'success', added, 0, null, duration);
      logger.info(`[MohistMC] Scraping completed: ${added} records in ${duration}ms`);
    } catch (error) {
      const duration = Date.now() - startTime;
      this.logScrape(aggregator, 'failed', added, 0, error.message, duration);
      logger.error(`[MohistMC] Scraping failed:`, error.message);
    }
  }

  upsertServer(aggregator, projectName) {
    aggregator.run(`
      INSERT INTO servers (name, display_name, description, category, website, source)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(name) DO UPDATE SET
        updated_at = CURRENT_TIMESTAMP
    `, [
      projectName.toLowerCase(),
      projectName,
      `${projectName} hybrid server`,
      'hybrid',
      'https://mohistmc.com',
      'mohistmc'
    ]);
    
    const result = aggregator.queryOne('SELECT id FROM servers WHERE name = ?', [projectName.toLowerCase()]);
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

  upsertBuild(aggregator, versionId, fileName, downloadUrl) {
    const buildNumber = fileName.split('-').pop()?.replace('.jar', '') || 'latest';
    
    aggregator.run(`
      INSERT INTO builds (version_id, build_number, channel, download_url, file_name)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(version_id, build_number) DO UPDATE SET
        download_url = excluded.download_url,
        updated_at = CURRENT_TIMESTAMP
    `, [versionId, buildNumber, 'stable', downloadUrl, fileName]);
  }
}

module.exports = MohistMCScraper;
