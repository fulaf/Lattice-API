const express = require('express');
const axios = require('axios');
const router = express.Router();
const authMiddleware = require('../middleware/auth');

module.exports = (aggregator) => {
  router.get('/', (req, res) => {
    res.json({
      success: true,
      message: 'Minecraft Server Aggregator API',
      version: '1.0.0',
      endpoints: {
        mirrors: '/api/v1/mirrors',
        serverInfo: '/api/v1/server/:name',
        categories: '/api/v1/categories',
        versions: '/api/v1/server/:name/versions',
        builds: '/api/v1/server/:name/builds/:version',
        download: '/api/v1/server/:name/download/:version',
        background: '/api/v1/background',
        health: '/api/v1/health',
        scrape: 'POST /api/v1/scrape (requires x-api-key header)'
      }
    });
  });

  router.get('/background', async (req, res) => {
    try {
      const response = await axios.get('https://app.zichen.zone/api/acg/api.php', {
        maxRedirects: 0,
        validateStatus: (status) => status === 302
      });
      const imageUrl = response.headers.location;
      res.json({ success: true, url: imageUrl });
    } catch (error) {
      res.json({ success: false, url: 'https://picsum.photos/1920/1080' });
    }
  });

  router.get('/health', (req, res) => {
    res.json({ success: true, status: 'healthy', timestamp: new Date().toISOString() });
  });

  router.get('/mirrors', (req, res) => {
    try {
      const { category, search } = req.query;
      const mirrors = aggregator.getMirrors({ category, search });
      const result = mirrors.map(m => ({
        name: m.name,
        sources: m.sources ? m.sources.split(',') : [],
        category: m.category,
        version_count: m.version_count,
        latest_version: m.latest_version
      }));
      res.json({ success: true, data: result });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  router.get('/server/:name', (req, res) => {
    try {
      const server = aggregator.getServerByName(req.params.name);
      if (!server) {
        return res.status(404).json({ success: false, error: 'Server not found' });
      }
      
      const allServers = aggregator.query(
        'SELECT DISTINCT source FROM servers WHERE name = ?',
        [req.params.name]
      );
      
      res.json({
        success: true,
        data: {
          name: server.name,
          display_name: server.display_name,
          description: server.description,
          category: server.category,
          sources: allServers.map(s => s.source),
          version_count: server.version_count,
          latest_version: server.latest_version
        }
      });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  router.get('/categories', (req, res) => {
    try {
      const categories = aggregator.getCategories();
      res.json({ success: true, data: categories });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  router.get('/server/:name/versions', (req, res) => {
    try {
      const { stable } = req.query;
      const versions = aggregator.query(`
        SELECT 
          v.version,
          v.minecraft_version,
          v.is_stable,
          COUNT(DISTINCT b.id) as build_count,
          COUNT(DISTINCT s.source) as source_count,
          GROUP_CONCAT(DISTINCT s.source) as sources
        FROM versions v
        JOIN servers s ON v.server_id = s.id
        LEFT JOIN builds b ON v.id = b.version_id
        WHERE s.name = ? ${stable !== 'false' ? 'AND v.is_stable = 1' : ''}
        GROUP BY v.id
        ORDER BY v.version DESC
      `, [req.params.name]);
      
      res.json({ success: true, data: versions });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  router.get('/server/:name/builds/:version', (req, res) => {
    try {
      const builds = aggregator.getBuildsFromAllSources(req.params.name, req.params.version);
      const result = builds.map(b => ({
        source: b.source,
        build_number: b.build_number,
        channel: b.channel,
        download_url: b.download_url,
        file_name: b.file_name,
        sha256: b.sha256,
        md5: b.md5,
        build_time: b.build_time
      }));
      res.json({ success: true, data: result });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  router.get('/server/:name/download/:version', (req, res) => {
    try {
      const serverName = req.params.name;
      const version = req.params.version;
      
      const mainBuilds = aggregator.query(`
        SELECT 
          b.build_number,
          b.download_url,
          b.file_name,
          b.sha256,
          b.md5,
          b.build_time,
          s.source
        FROM builds b
        JOIN versions v ON b.version_id = v.id
        JOIN servers s ON v.server_id = s.id
        WHERE s.name = ? AND v.version = ?
        ORDER BY b.build_time DESC
      `, [serverName, version]);
      
      const fastMirrorBuilds = aggregator.query(`
        SELECT 
          b.build_number,
          b.download_url,
          b.file_name,
          b.sha256,
          b.md5,
          b.build_time,
          s.source
        FROM builds b
        JOIN versions v ON b.version_id = v.id
        JOIN servers s ON v.server_id = s.id
        WHERE s.name = ? AND v.version = ?
        ORDER BY b.build_time DESC
      `, [`${serverName}-fastmirror`, version]);
      
      const builds = [...mainBuilds, ...fastMirrorBuilds];
      
      if (!builds || builds.length === 0) {
        return res.status(404).json({ success: false, error: 'No builds found' });
      }
      
      const downloads = builds.map(b => ({
        source: b.source,
        build_number: b.build_number,
        download_url: b.download_url,
        file_name: b.file_name,
        sha256: b.sha256,
        md5: b.md5,
        build_time: b.build_time
      }));
      
      res.json({
        success: true,
        data: {
          server: serverName,
          version: version,
          downloads: downloads
        }
      });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  router.post('/scrape', authMiddleware, async (req, res) => {
    try {
      const { force } = req.body;
      await aggregator.scrapeAll(force);
      res.json({ success: true, message: 'Scrape triggered' });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  router.get('/stats', (req, res) => {
    try {
      const stats = aggregator.getStats();
      res.json({ success: true, data: stats });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  router.get('/logs', (req, res) => {
    try {
      const { limit = 10 } = req.query;
      const logs = aggregator.getScrapeLogs(parseInt(limit));
      res.json({ success: true, data: logs });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  return router;
};
