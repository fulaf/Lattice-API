const BaseScraper = require('./base');
const logger = require('../utils/logger');

class PurpurMCScraper extends BaseScraper {
  constructor() {
    super('purpurmc', 'https://api.purpurmc.org/v2');
    this.projects = ['purpur', 'purformance'];
  }

  async scrape(aggregator) {
    const startTime = Date.now();
    let added = 0;
    let updated = 0;

    try {
      for (const projectId of this.projects) {
        logger.info(`[PurpurMC] Scraping ${projectId}...`);
        
        try {
          const projectData = await this.fetch(`/${projectId}`);
          const versions = projectData.versions || [];
          const currentVersion = projectData.metadata?.current;

          const serverId = this.upsertServer(aggregator, projectId, projectData);

          const recentVersions = currentVersion 
            ? versions.filter(v => v === currentVersion).concat(versions.filter(v => v !== currentVersion).slice(0, 5))
            : versions.slice(0, 6);

          for (const version of recentVersions) {
            try {
              const versionData = await this.fetch(`/${projectId}/${version}`);
              const versionId = this.upsertVersion(aggregator, serverId, version);

              const latestBuild = versionData.builds?.latest;
              if (latestBuild) {
                try {
                  const buildData = await this.fetch(`/${projectId}/${version}/builds/${latestBuild}`);
                  this.upsertBuild(aggregator, versionId, latestBuild, buildData, projectId, version);
                  added++;
                } catch (err) {
                  logger.warn(`[PurpurMC] Failed to fetch build ${latestBuild}: ${err.message}`);
                }
              }
            } catch (err) {
              logger.warn(`[PurpurMC] Failed to fetch version ${version}: ${err.message}`);
            }
          }
        } catch (err) {
          logger.error(`[PurpurMC] Failed to fetch project ${projectId}: ${err.message}`);
        }
      }

      const duration = Date.now() - startTime;
      this.logScrape(aggregator, 'success', added, updated, null, duration);
      logger.info(`[PurpurMC] Scraping completed: ${added} records in ${duration}ms`);
    } catch (error) {
      const duration = Date.now() - startTime;
      this.logScrape(aggregator, 'failed', added, updated, error.message, duration);
      logger.error(`[PurpurMC] Scraping failed:`, error.message);
    }
  }

  upsertServer(aggregator, projectId, projectData) {
    const existing = aggregator.queryOne('SELECT id, source FROM servers WHERE name = ?', [projectId]);
    
    if (existing) {
      if (!existing.source.includes('purpurmc')) {
        aggregator.run(`
          UPDATE servers SET source = source || ',purpurmc', updated_at = CURRENT_TIMESTAMP
          WHERE name = ?
        `, [projectId]);
      }
      return existing.id;
    }
    
    aggregator.run(`
      INSERT INTO servers (name, display_name, description, category, website, source)
      VALUES (?, ?, ?, ?, ?, ?)
    `, [
      projectId,
      projectId.charAt(0).toUpperCase() + projectId.slice(1),
      `${projectId} server`,
      'vanilla',
      `https://${projectId}mc.org`,
      'purpurmc'
    ]);
    
    const result = aggregator.queryOne('SELECT id FROM servers WHERE name = ?', [projectId]);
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

  upsertBuild(aggregator, versionId, buildNumber, buildData, projectId, version) {
    const downloadUrl = `https://api.purpurmc.org/v2/${projectId}/${version}/${buildNumber}/download`;
    
    aggregator.run(`
      INSERT INTO builds (version_id, build_number, channel, download_url, file_name, md5, build_time)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(version_id, build_number) DO UPDATE SET
        download_url = excluded.download_url,
        md5 = excluded.md5,
        updated_at = CURRENT_TIMESTAMP
    `, [
      versionId,
      String(buildNumber),
      buildData.result === 'SUCCESS' ? 'stable' : 'experimental',
      downloadUrl,
      `${projectId}-${version}-${buildNumber}.jar`,
      buildData.md5 || null,
      buildData.timestamp ? new Date(buildData.timestamp).toISOString() : null
    ]);
  }
}

module.exports = PurpurMCScraper;
