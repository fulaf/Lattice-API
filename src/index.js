require('dotenv').config();
const { initDatabase, closeDatabase } = require('./config/database');
const { initializeDatabase } = require('./database/schema');
const AggregatorService = require('./services/aggregator');
const { createApp, createServer } = require('./app');
const logger = require('./utils/logger');

const PORT = process.env.PORT || 3000;
const HTTPS_PORT = process.env.HTTPS_PORT || 3443;

async function main() {
  try {
    await initDatabase();
    initializeDatabase();
    
    const aggregator = new AggregatorService();
    
    const app = createApp(aggregator);

    const httpServer = app.listen(PORT, '0.0.0.0', async () => {
      logger.info(`HTTP Server running on 0.0.0.0:${PORT}`);
    });

    const httpsServer = createServer(app, HTTPS_PORT);
    if (httpsServer) {
      httpsServer.listen(HTTPS_PORT, '0.0.0.0', () => {
        logger.info(`HTTPS Server running on 0.0.0.0:${HTTPS_PORT}`);
      });
    } else {
      logger.warn('HTTPS not configured - SSL certificates not found');
    }

    const shouldScrape = aggregator.shouldScrapeToday();
    if (shouldScrape) {
      logger.info('First run today, starting initial scrape...');
      try {
        await aggregator.scrapeAll();
      } catch (error) {
        logger.error('Initial scrape failed:', error.message);
      }
    } else {
      logger.info('Already scraped today, using cached data');
    }

    process.on('SIGTERM', () => {
      logger.info('SIGTERM received, shutting down...');
      httpServer.close();
      if (httpsServer) httpsServer.close();
      closeDatabase();
      process.exit(0);
    });

    process.on('SIGINT', () => {
      logger.info('SIGINT received, shutting down...');
      httpServer.close();
      if (httpsServer) httpsServer.close();
      closeDatabase();
      process.exit(0);
    });
  } catch (error) {
    logger.error('Failed to start application:', error);
    process.exit(1);
  }
}

main();
