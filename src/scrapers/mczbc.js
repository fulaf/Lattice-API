const BaseScraper = require('./base');
const logger = require('../utils/logger');

class MCZBCScraper extends BaseScraper {
  constructor() {
    super('mczbc', 'https://lib.mczbc.cn');
    this.basePath = '/蓝夜科技资源中心/[我的世界]开服工具/服务器核心';
  }

  async scrape(aggregator) {
    const startTime = Date.now();
    let added = 0;

    try {
      logger.info('[MCZBC] Scraping from AList...');
      
      const folders = await this.listFolder(this.basePath);
      const categoryMap = {
        'paper': 'vanilla',
        'purpur': 'vanilla',
        'folia': 'vanilla',
        'velocity': 'proxy',
        'arclight': 'hybrid',
        'mohist': 'hybrid',
        'catserver': 'hybrid',
        'forge': 'modded',
        'fabric': 'modded',
        'neoforge': 'modded',
        'leaves': 'vanilla',
        'leaf': 'vanilla'
      };

      for (const folder of folders) {
        if (!folder.is_dir) continue;
        
        const serverName = folder.name.toLowerCase();
        const category = categoryMap[serverName] || 'other';
        const serverId = this.upsertServer(aggregator, serverName, category);

        try {
          const versions = await this.listFolder(`${this.basePath}/${folder.name}`);
          
          for (const versionFolder of versions) {
            if (!versionFolder.is_dir) continue;
            
            const version = versionFolder.name;
            const versionId = this.upsertVersion(aggregator, serverId, version);

            try {
              const files = await this.listFolder(`${this.basePath}/${folder.name}/${version}`);
              
              for (const file of files) {
                if (file.is_dir) continue;
                if (file.name.endsWith('.jar') || file.name.endsWith('.zip')) {
                  const downloadUrl = await this.getDownloadUrl(`${this.basePath}/${folder.name}/${version}/${file.name}`);
                  this.upsertBuild(aggregator, versionId, file, downloadUrl);
                  added++;
                }
              }
            } catch (err) {
              logger.warn(`[MCZBC] Failed to list files for ${folder.name}/${version}: ${err.message}`);
            }
          }
        } catch (err) {
          logger.warn(`[MCZBC] Failed to list versions for ${folder.name}: ${err.message}`);
        }
      }

      const duration = Date.now() - startTime;
      this.logScrape(aggregator, 'success', added, 0, null, duration);
      logger.info(`[MCZBC] Scraping completed: ${added} records in ${duration}ms`);
    } catch (error) {
      const duration = Date.now() - startTime;
      this.logScrape(aggregator, 'failed', added, 0, error.message, duration);
      logger.error(`[MCZBC] Scraping failed:`, error.message);
    }
  }

  async listFolder(path) {
    const response = await this.client.post('/api/fs/list', { path }, {
      headers: { 'Content-Type': 'application/json' }
    });
    return response.data?.data?.content || [];
  }

  async getDownloadUrl(path) {
    const response = await this.client.post('/api/fs/get', { path }, {
      headers: { 'Content-Type': 'application/json' }
    });
    return response.data?.data?.raw_url || `${this.baseUrl}/d${path}`;
  }

  upsertServer(aggregator, name, category) {
    aggregator.run(`
      INSERT INTO servers (name, display_name, description, category, website, source)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(name) DO UPDATE SET
        category = excluded.category,
        updated_at = CURRENT_TIMESTAMP
    `, [
      name,
      name.charAt(0).toUpperCase() + name.slice(1),
      `${name} server`,
      category,
      'https://lib.mczbc.cn',
      'mczbc'
    ]);
    
    const result = aggregator.queryOne('SELECT id FROM servers WHERE name = ?', [name]);
    return result.id;
  }

  upsertVersion(aggregator, serverId, version) {
    const mcVersion = version.match(/\d+\.\d+(\.\d+)?/)?.[0] || version;
    aggregator.run(`
      INSERT INTO versions (server_id, version, minecraft_version, is_stable)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(server_id, version) DO UPDATE SET
        updated_at = CURRENT_TIMESTAMP
    `, [serverId, version, mcVersion, 1]);
    
    const result = aggregator.queryOne('SELECT id FROM versions WHERE server_id = ? AND version = ?', [serverId, version]);
    return result.id;
  }

  upsertBuild(aggregator, versionId, file, downloadUrl) {
    aggregator.run(`
      INSERT INTO builds (version_id, build_number, channel, download_url, file_name, build_time)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(version_id, build_number) DO UPDATE SET
        download_url = excluded.download_url,
        updated_at = CURRENT_TIMESTAMP
    `, [
      versionId,
      'latest',
      'stable',
      downloadUrl,
      file.name,
      file.modified ? new Date(file.modified).toISOString() : null
    ]);
  }
}

module.exports = MCZBCScraper;
