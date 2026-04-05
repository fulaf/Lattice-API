const BaseScraper = require('./base');
const logger = require('../utils/logger');

class PaperMCScraper extends BaseScraper {
  constructor() {
    super('papermc', 'https://fill.papermc.io/v3');
    this.projects = ['paper', 'folia', 'velocity', 'waterfall', 'travertine'];
  }

  async scrape(aggregator) {
    const startTime = Date.now();
    let added = 0;
    let updated = 0;

    try {
      for (const projectId of this.projects) {
        logger.info(`[PaperMC] Scraping ${projectId}...`);
        
        const projectData = await this.fetch(`/projects/${projectId}`);
        const versions = projectData.versions || {};

        const serverId = this.upsertServer(aggregator, projectId, projectData);

        for (const [versionGroup, versionList] of Object.entries(versions)) {
          for (const version of versionList) {
            const versionId = this.upsertVersion(aggregator, serverId, version, versionGroup);
            
            try {
              const buildsData = await this.fetch(`/projects/${projectId}/versions/${version}/builds`);
              const builds = buildsData || [];

              for (const build of builds) {
                const downloadInfo = build.downloads?.['server:default'];
                if (downloadInfo) {
                  this.upsertBuild(aggregator, versionId, build, downloadInfo);
                  added++;
                }
              }
            } catch (err) {
              logger.warn(`[PaperMC] Failed to fetch builds for ${projectId} ${version}: ${err.message}`);
            }
          }
        }
      }

      const duration = Date.now() - startTime;
      this.logScrape(aggregator, 'success', added, updated, null, duration);
      logger.info(`[PaperMC] Scraping completed: ${added} records in ${duration}ms`);
    } catch (error) {
      const duration = Date.now() - startTime;
      this.logScrape(aggregator, 'failed', added, updated, error.message, duration);
      logger.error(`[PaperMC] Scraping failed:`, error.message);
    }
  }

  upsertServer(aggregator, projectId, projectData) {
    const category = this.getCategory(projectId);
    
    const existing = aggregator.queryOne('SELECT id, source FROM servers WHERE name = ?', [projectId]);
    
    if (existing) {
      if (!existing.source.includes('papermc')) {
        aggregator.run(`
          UPDATE servers SET source = source || ',papermc', updated_at = CURRENT_TIMESTAMP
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
      projectData.name || projectId.charAt(0).toUpperCase() + projectId.slice(1),
      `${projectId} server`,
      category,
      `https://${projectId}.io`,
      'papermc'
    ]);
    
    const result = aggregator.queryOne('SELECT id FROM servers WHERE name = ?', [projectId]);
    return result.id;
  }

  upsertVersion(aggregator, serverId, version, minecraftVersion) {
    const isStable = !version.includes('-') || (!version.includes('pre') && !version.includes('rc') && !version.includes('SNAPSHOT'));
    
    aggregator.run(`
      INSERT INTO versions (server_id, version, minecraft_version, is_stable)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(server_id, version) DO UPDATE SET
        minecraft_version = excluded.minecraft_version,
        updated_at = CURRENT_TIMESTAMP
    `, [serverId, version, minecraftVersion, isStable ? 1 : 0]);
    
    const result = aggregator.queryOne('SELECT id FROM versions WHERE server_id = ? AND version = ?', [serverId, version]);
    return result.id;
  }

  upsertBuild(aggregator, versionId, build, downloadInfo) {
    aggregator.run(`
      INSERT INTO builds (version_id, build_number, channel, download_url, file_name, sha256, build_time)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(version_id, build_number) DO UPDATE SET
        download_url = excluded.download_url,
        file_name = excluded.file_name,
        sha256 = excluded.sha256,
        updated_at = CURRENT_TIMESTAMP
    `, [
      versionId,
      String(build.id || build.build),
      build.channel?.toLowerCase() || 'stable',
      downloadInfo.url || '',
      downloadInfo.name || '',
      downloadInfo.checksums?.sha256 || null,
      build.time ? new Date(build.time).toISOString() : null
    ]);
  }

  getCategory(projectId) {
    const categories = {
      paper: 'vanilla',
      folia: 'vanilla',
      velocity: 'proxy',
      waterfall: 'proxy',
      travertine: 'proxy'
    };
    return categories[projectId] || 'other';
  }
}

module.exports = PaperMCScraper;
