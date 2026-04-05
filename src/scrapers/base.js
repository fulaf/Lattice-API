const axios = require('axios');
const logger = require('../utils/logger');

class BaseScraper {
  constructor(name, baseUrl) {
    this.name = name;
    this.baseUrl = baseUrl;
    this.client = axios.create({
      baseURL: baseUrl,
      timeout: parseInt(process.env.REQUEST_TIMEOUT_MS) || 30000,
      headers: {
        'User-Agent': process.env.USER_AGENT || 'MinecraftServerAggregator/1.0.0'
      }
    });
  }

  async fetch(endpoint, options = {}) {
    try {
      const response = await this.client.get(endpoint, options);
      return response.data;
    } catch (error) {
      logger.error(`[${this.name}] Fetch error for ${endpoint}:`, error.message);
      throw error;
    }
  }

  async scrape(aggregator) {
    throw new Error('scrape() must be implemented by subclass');
  }

  logScrape(aggregator, status, added = 0, updated = 0, error = null, duration = 0) {
    aggregator.run(`
      INSERT INTO scrape_logs (source, status, records_added, records_updated, error_message, duration_ms)
      VALUES (?, ?, ?, ?, ?, ?)
    `, [this.name, status, added, updated, error, duration]);
  }
}

module.exports = BaseScraper;
