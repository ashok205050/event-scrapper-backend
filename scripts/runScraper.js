require('dotenv').config({ path: '../.env' });
const mongoose = require('mongoose');
const { runAllScrapers } = require('../scrapers/scrapeManager');

async function runScraper() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');
    
    await runAllScrapers();
    
    console.log('Scraping completed');
    process.exit(0);
  } catch (error) {
    console.error('Scraper error:', error);
    process.exit(1);
  }
}

runScraper();
