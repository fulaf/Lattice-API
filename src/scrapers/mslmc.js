const BaseScraper = require('./base');
const logger = require('../utils/logger');

class MSLMCScraper extends BaseScraper {
  constructor() {
    super('mslmc', 'https://api.mslmc.cn/v4');
    this.categories = {
      pluginsCore: 'vanilla',
      pluginsAndModsCore_Forge: 'hybrid',
      pluginsAndModsCore_Fabric: 'hybrid',
      modsCore_Forge: 'modded',
      modsCore_Fabric: 'modded',
      vanillaCore: 'vanilla',
      bedrockCore: 'bedrock',
      proxyCore: 'proxy'
    };
    this.rateLimited = false;
  }

  async scrape(aggregator) {
    if (this.rateLimited) {
      logger.info('[MSLMC] Previously rate limited, skipping...');
      return;
    }

    const startTime = Date.now();
    let added = 0;

    try {
      logger.info('[MSLMC] Scraping mirrors...');
      
      const mirrorsData = await this.fetch('/mirrors');
      const mirrors = mirrorsData.data || {};

      for (const [category, servers] of Object.entries(mirrors)) {
        if (this.rateLimited) {
          logger.warn('[MSLMC] Rate limited, aborting scrape');
          break;
        }

        const categoryType = this.categories[category] || 'other';
        
        for (const serverName of servers) {
          if (this.rateLimited) {
            logger.warn('[MSLMC] Rate limited, aborting scrape');
            break;
          }

          try {
            logger.info(`[MSLMC] Scraping ${serverName}...`);
            
            const versionsData = await this.fetch(`/mirrors/${serverName}`);
            const versions = versionsData.data?.versions || [];
            const description = versionsData.data?.description || '';

            const serverId = this.upsertServer(aggregator, serverName, description, categoryType);

            for (const version of versions.slice(0, 10)) {
              if (this.rateLimited) {
                logger.warn('[MSLMC] Rate limited, aborting scrape');
                break;
              }

              const versionId = this.upsertVersion(aggregator, serverId, version);

              try {
                await new Promise(resolve => setTimeout(resolve, 300));
                const downloadData = await this.fetch(`/download/server/${serverName}/${version}`);
                if (downloadData.data?.url) {
                  this.upsertBuild(aggregator, versionId, version, downloadData.data);
                  added++;
                }
              } catch (err) {
                if (err.response?.status === 429) {
                  this.rateLimited = true;
                  logger.warn('[MSLMC] Rate limited! Aborting all further requests from MSLMC');
                  break;
                }
              }
            }
          } catch (err) {
            if (err.response?.status === 429) {
              this.rateLimited = true;
              logger.warn('[MSLMC] Rate limited! Aborting all further requests from MSLMC');
              break;
            }
          }
        }
      }

      const duration = Date.now() - startTime;
      if (this.rateLimited) {
        this.logScrape(aggregator, 'partial', added, 0, 'Rate limited by API', duration);
        logger.warn(`[MSLMC] Scraping aborted due to rate limit: ${added} records in ${duration}ms`);
      } else {
        this.logScrape(aggregator, 'success', added, 0, null, duration);
        logger.info(`[MSLMC] Scraping completed: ${added} records in ${duration}ms`);
      }
    } catch (error) {
      const duration = Date.now() - startTime;
      this.logScrape(aggregator, 'failed', added, 0, error.message, duration);
      logger.error(`[MSLMC] Scraping failed:`, error.message);
    }
  }

  upsertServer(aggregator, name, description, category) {
    aggregator.run(`
      INSERT INTO servers (name, display_name, description, category, website, source)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(name) DO UPDATE SET
        description = excluded.description,
        category = excluded.category,
        updated_at = CURRENT_TIMESTAMP
    `, [
      name,
      name.charAt(0).toUpperCase() + name.slice(1).replace(/-/g, ' '),
      description || `${name} server`,
      category,
      'https://dl.mslmc.cn',
      'mslmc'
    ]);
    
    const result = aggregator.queryOne('SELECT id FROM servers WHERE name = ?', [name]);
    return result.id;
  }

  upsertVersion(aggregator, serverId, version) {
    const isStable = !version.includes('-') || (!version.includes('pre') && !version.includes('rc') && !version.includes('snapshot'));
    const minecraftVersion = version.split('-')[0];
    
    aggregator.run(`
      INSERT INTO versions (server_id, version, minecraft_version, is_stable)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(server_id, version) DO UPDATE SET
        updated_at = CURRENT_TIMESTAMP
    `, [serverId, version, minecraftVersion, isStable ? 1 : 0]);
    
    const result = aggregator.queryOne('SELECT id FROM versions WHERE server_id = ? AND version = ?', [serverId, version]);
    return result.id;
  }

  upsertBuild(aggregator, versionId, version, downloadData) {
    const fileName = downloadData.url?.split('/').pop() || `${version}.jar`;
    
    aggregator.run(`
      INSERT INTO builds (version_id, build_number, channel, download_url, file_name, sha256)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(version_id, build_number) DO UPDATE SET
        download_url = excluded.download_url,
        sha256 = excluded.sha256,
        updated_at = CURRENT_TIMESTAMP
    `, [
      versionId,
      'latest',
      'stable',
      downloadData.url,
      fileName,
      downloadData.sha256 || null
    ]);
  }
}

module.exports = MSLMCScraper;
