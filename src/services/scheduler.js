const cron = require('node-cron');
const logger = require('../utils/logger');

class Scheduler {
  constructor(aggregatorService) {
    this.aggregator = aggregatorService;
    this.jobs = [];
  }

  start() {
    const intervalHours = parseInt(process.env.SCRAPE_INTERVAL_HOURS) || 6;
    const cronExpression = `0 */${intervalHours} * * *`;

    const fullScrapeJob = cron.schedule(cronExpression, async () => {
      logger.info('Scheduled full scrape starting...');
      try {
        await this.aggregator.scrapeAll();
      } catch (error) {
        logger.error('Scheduled scrape failed:', error.message);
      }
    });

    this.jobs.push({ name: 'full-scrape', job: fullScrapeJob });
    logger.info(`Scheduler started: full scrape every ${intervalHours} hours`);

    this.runInitialScrape();
  }

  async runInitialScrape() {
    logger.info('Running initial scrape...');
    try {
      await this.aggregator.scrapeAll();
    } catch (error) {
      logger.error('Initial scrape failed:', error.message);
    }
  }

  stop() {
    this.jobs.forEach(({ name, job }) => {
      job.stop();
      logger.info(`Stopped job: ${name}`);
    });
    this.jobs = [];
  }

  async triggerScrape(source = null) {
    if (source) {
      await this.aggregator.scrapeSource(source);
    } else {
      await this.aggregator.scrapeAll();
    }
  }
}

module.exports = Scheduler;
