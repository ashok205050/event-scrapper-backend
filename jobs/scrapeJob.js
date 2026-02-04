const cron = require('node-cron');
const { runAllScrapers } = require('../scrapers/scrapeManager');

function startScrapingJob() {
  console.log('Initializing scraping scheduler...');

  cron.schedule('0 */6 * * *', async () => {
    console.log('Scheduled scrape triggered');
    try {
      await runAllScrapers();
    } catch (error) {
      console.error('Scheduled scrape failed:', error);
    }
  });

  console.log('Scraping job scheduled to run every 6 hours');

  setTimeout(async () => {
    console.log('Running initial scrape...');
    try {
      await runAllScrapers();
    } catch (error) {
      console.error('Initial scrape failed:', error);
    }
  }, 30000);
}

module.exports = { startScrapingJob };
