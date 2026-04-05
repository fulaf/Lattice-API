const BaseScraper = require('./base');
const logger = require('../utils/logger');

class FastMirrorScraper extends BaseScraper {
  constructor() {
    super('fastmirror', 'https://download.fastmirror.net');
  }

  async scrape(aggregator) {
    const startTime = Date.now();
    let added = 0;

    try {
      logger.info('[FastMirror] Scraping...');
      
      const response = await this.fetch('/api/v3');
      const servers = response.data || [];

      for (const server of servers) {
        const name = server.name?.toLowerCase();
        if (!name) continue;
        
        const serverId = this.upsertServer(aggregator, name, server);
        const mcVersions = server.mc_versions || [];

        for (const mcVersion of mcVersions.slice(0, 25)) {
          const versionId = this.upsertVersion(aggregator, serverId, mcVersion);

          try {
            const buildsResponse = await this.fetch(`/api/v3/${server.name}/${mcVersion}?offset=0&limit=3`);
            const buildsData = buildsResponse.data || buildsResponse;
            const builds = buildsData.builds || [];
            
            for (const build of builds) {
              this.upsertBuild(aggregator, versionId, build, server.name, mcVersion);
              added++;
            }
          } catch (err) {
            logger.warn(`[FastMirror] Failed to fetch builds for ${name} ${mcVersion}: ${err.message}`);
          }
        }
      }

      const duration = Date.now() - startTime;
      this.logScrape(aggregator, 'success', added, 0, null, duration);
      logger.info(`[FastMirror] Scraping completed: ${added} records in ${duration}ms`);
    } catch (error) {
      const duration = Date.now() - startTime;
      this.logScrape(aggregator, 'failed', added, 0, error.message, duration);
      logger.error(`[FastMirror] Scraping failed:`, error.message);
    }
  }

  upsertServer(aggregator, name, serverData) {
    const category = this.getCategory(name, serverData?.tag);
    const serverName = `${name}-fastmirror`;  // 创建独立的服务器记录
    
    const existing = aggregator.queryOne('SELECT id FROM servers WHERE name = ?', [serverName]);
    
    if (existing) {
      return existing.id;
    }
    
    aggregator.run(`
      INSERT INTO servers (name, display_name, description, category, website, source)
      VALUES (?, ?, ?, ?, ?, ?)
    `, [
      serverName,
      `${serverData?.name || name} (FastMirror)`,
      `${name} server via FastMirror`,
      category,
      'https://www.fastmirror.net',
      'fastmirror'
    ]);
    
    const result = aggregator.queryOne('SELECT id FROM servers WHERE name = ?', [serverName]);
    return result.id;
  }

  upsertVersion(aggregator, serverId, mcVersion) {
    aggregator.run(`
      INSERT INTO versions (server_id, version, minecraft_version, is_stable)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(server_id, version) DO UPDATE SET
        updated_at = CURRENT_TIMESTAMP
    `, [serverId, mcVersion, mcVersion, 1]);
    
    const result = aggregator.queryOne('SELECT id FROM versions WHERE server_id = ? AND version = ?', [serverId, mcVersion]);
    return result.id;
  }

  upsertBuild(aggregator, versionId, build, serverName, mcVersion) {
    const coreVersion = build.core_version || 'latest';
    const downloadUrl = `https://download.fastmirror.net/download/${serverName}/${mcVersion}/${coreVersion}`;
    const fileName = `${serverName}-${mcVersion}-${coreVersion}.jar`;
    
    aggregator.run(`
      INSERT INTO builds (version_id, build_number, channel, download_url, file_name, sha256, build_time)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(version_id, build_number) DO UPDATE SET
        download_url = excluded.download_url,
        sha256 = excluded.sha256,
        updated_at = CURRENT_TIMESTAMP
    `, [
      versionId,
      coreVersion,
      'stable',
      downloadUrl,
      fileName,
      build.sha1 || null,
      build.update_time ? new Date(build.update_time).toISOString() : null
    ]);
  }

  getCategory(name, tag) {
    const categoryMap = {
      paper: 'vanilla',
      purpur: 'vanilla',
      folia: 'vanilla',
      leaves: 'vanilla',
      spongevanilla: 'vanilla',
      velocity: 'proxy',
      bungeecord: 'proxy',
      forge: 'modded',
      fabric: 'modded',
      spongeforge: 'modded',
      spongeneo: 'modded',
      arclight: 'hybrid',
      catserver: 'hybrid'
    };
    return categoryMap[name] || (tag === 'mod' ? 'modded' : tag === 'proxy' ? 'proxy' : tag === 'bedrock' ? 'bedrock' : 'vanilla');
  }
}

module.exports = FastMirrorScraper;
