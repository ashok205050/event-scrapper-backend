const Event = require('../models/Event');
const { scrapeEventbrite, generateContentHash } = require('./eventbriteScraper');
const { scrapeMeetup } = require('./meetupScraper');
const { scrapeHumanitix } = require('./humanitixScraper');


async function processScrapedEvents(scrapedEvents) {
  const stats = {
    new: 0,
    updated: 0,
    unchanged: 0,
    markedInactive: 0
  };

  const scrapedUrls = new Set();

  for (const eventData of scrapedEvents) {
    try {
      scrapedUrls.add(eventData.originalUrl);

      const existingEvent = await Event.findOne({ originalUrl: eventData.originalUrl });

      if (!existingEvent) {
        const newEvent = new Event({
          ...eventData,
          status: 'new'
        });
        await newEvent.save();
        stats.new++;
        console.log(`[NEW] ${eventData.title}`);
      } else {
        const newHash = generateContentHash(eventData);
        
        if (existingEvent.contentHash !== newHash) {
          existingEvent.title = eventData.title;
          existingEvent.dateTime = eventData.dateTime;
          existingEvent.endDateTime = eventData.endDateTime;
          existingEvent.venueName = eventData.venueName;
          existingEvent.venueAddress = eventData.venueAddress;
          existingEvent.description = eventData.description;
          existingEvent.imageUrl = eventData.imageUrl;
          existingEvent.contentHash = newHash;
          existingEvent.lastScrapedAt = new Date();
          
          if (existingEvent.status !== 'imported') {
            existingEvent.status = 'updated';
          }
          
          await existingEvent.save();
          stats.updated++;
          console.log(`[UPDATED] ${eventData.title}`);
        } else {
          existingEvent.lastScrapedAt = new Date();
          await existingEvent.save();
          stats.unchanged++;
        }
      }
    } catch (err) {
      console.error(`Error processing event "${eventData.title}":`, err.message);
    }
  }

  return { stats, scrapedUrls };
}

async function markInactiveEvents(sourceWebsite, scrapedUrls) {
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - 1); 

  const result = await Event.updateMany(
    {
      sourceWebsite,
      originalUrl: { $nin: Array.from(scrapedUrls) },
      status: { $ne: 'imported' }, 
      lastScrapedAt: { $lt: cutoffDate }
    },
    {
      $set: { status: 'inactive' }
    }
  );

  return result.modifiedCount;
}


async function markPastEventsInactive() {
  const now = new Date();
  
  const result = await Event.updateMany(
    {
      dateTime: { $lt: now },
      status: { $nin: ['inactive', 'imported'] }
    },
    {
      $set: { status: 'inactive' }
    }
  );

  return result.modifiedCount;
}


async function runAllScrapers() {
  console.log('='.repeat(50));
  console.log(`Starting scrape at ${new Date().toISOString()}`);
  console.log('='.repeat(50));

  const allStats = {
    new: 0,
    updated: 0,
    unchanged: 0,
    markedInactive: 0
  };

  try {
    const [eventbriteEvents, meetupEvents, humanitixEvents] = await Promise.all([
      scrapeEventbrite(),
      scrapeMeetup(),
      scrapeHumanitix()
    ]);

    if (eventbriteEvents.length > 0) {
      const { stats, scrapedUrls } = await processScrapedEvents(eventbriteEvents);
      Object.keys(stats).forEach(key => allStats[key] += stats[key]);
      const inactive = await markInactiveEvents('Eventbrite', scrapedUrls);
      allStats.markedInactive += inactive;
    }

    if (meetupEvents.length > 0) {
      const { stats, scrapedUrls } = await processScrapedEvents(meetupEvents);
      Object.keys(stats).forEach(key => allStats[key] += stats[key]);
      const inactive = await markInactiveEvents('Meetup', scrapedUrls);
      allStats.markedInactive += inactive;
    }

    if (humanitixEvents.length > 0) {
      const { stats, scrapedUrls } = await processScrapedEvents(humanitixEvents);
      Object.keys(stats).forEach(key => allStats[key] += stats[key]);
      const inactive = await markInactiveEvents('Humanitix', scrapedUrls);
      allStats.markedInactive += inactive;
    }

    const pastInactive = await markPastEventsInactive();
    allStats.markedInactive += pastInactive;

  } catch (error) {
    console.error('Error in runAllScrapers:', error);
  }

  console.log('='.repeat(50));
  console.log('Scraping complete!');
  console.log(`New: ${allStats.new}, Updated: ${allStats.updated}, Unchanged: ${allStats.unchanged}, Marked Inactive: ${allStats.markedInactive}`);
  console.log('='.repeat(50));

  return allStats;
}

module.exports = { runAllScrapers, processScrapedEvents, markInactiveEvents };
