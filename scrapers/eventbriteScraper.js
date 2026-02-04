const axios = require('axios');
const cheerio = require('cheerio');
const crypto = require('crypto');

const EVENTBRITE_SYDNEY_URL = 'https://www.eventbrite.com.au/d/australia--sydney/events/';

function generateContentHash(event) {
  const content = `${event.title}|${event.dateTime}|${event.venueName}|${event.description}`;
  return crypto.createHash('md5').update(content).digest('hex');
}

async function scrapeEventbrite() {
  console.log('Starting Eventbrite scraper...');
  const events = [];

  try {
    const response = await axios.get(EVENTBRITE_SYDNEY_URL, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5'
      },
      timeout: 30000
    });

    const $ = cheerio.load(response.data);

    $('[data-testid="event-card"], .search-event-card-wrapper, .eds-event-card, article[data-event-id]').each((index, element) => {
      try {
        const $el = $(element);
        
        const title = $el.find('[data-testid="event-card-title"], .eds-event-card__formatted-name--is-clamped, h2, h3').first().text().trim();
        const dateText = $el.find('[data-testid="event-card-date"], .eds-event-card-content__sub-title, time').first().text().trim();
        const venue = $el.find('[data-testid="event-card-location"], .card-text--truncated__one').first().text().trim();
        const link = $el.find('a[href*="eventbrite"]').first().attr('href') || $el.find('a').first().attr('href');
        const image = $el.find('img').first().attr('src') || $el.find('img').first().attr('data-src');
        const description = $el.find('.eds-text-bs--fixed, .event-card-description, p').first().text().trim();

        if (title && link) {
          const fullUrl = link.startsWith('http') ? link : `https://www.eventbrite.com.au${link}`;
          
          let dateTime = new Date();
          if (dateText) {
            try {
              dateTime = parseDateText(dateText);
            } catch (e) {
              dateTime = new Date();
            }
          }

          const event = {
            title,
            dateTime,
            venueName: venue || 'Sydney, Australia',
            venueAddress: '',
            city: 'Sydney',
            description: description || '',
            category: 'General',
            tags: ['eventbrite'],
            imageUrl: image || '',
            sourceWebsite: 'Eventbrite',
            originalUrl: fullUrl.split('?')[0], 
            lastScrapedAt: new Date()
          };

          event.contentHash = generateContentHash(event);
          events.push(event);
        }
      } catch (err) {
        console.error('Error parsing Eventbrite event:', err.message);
      }
    });

    const scriptTags = $('script[type="application/ld+json"]');
    scriptTags.each((i, script) => {
      try {
        const json = JSON.parse($(script).html());
        if (json['@type'] === 'Event' || (Array.isArray(json) && json[0]?.['@type'] === 'Event')) {
          const eventData = Array.isArray(json) ? json : [json];
          eventData.forEach(e => {
            if (e['@type'] === 'Event') {
              const event = {
                title: e.name,
                dateTime: new Date(e.startDate),
                endDateTime: e.endDate ? new Date(e.endDate) : null,
                venueName: e.location?.name || 'Sydney',
                venueAddress: e.location?.address?.streetAddress || '',
                city: 'Sydney',
                description: e.description || '',
                category: 'General',
                tags: ['eventbrite'],
                imageUrl: e.image || '',
                sourceWebsite: 'Eventbrite',
                originalUrl: e.url,
                lastScrapedAt: new Date()
              };
              event.contentHash = generateContentHash(event);
              events.push(event);
            }
          });
        }
      } catch (e) {
      }
    });

    console.log(`Eventbrite: Found ${events.length} events`);
  } catch (error) {
    console.error('Error scraping Eventbrite:', error.message);
  }

  return events;
}

function parseDateText(dateText) {
  const now = new Date();
  const lowerText = dateText.toLowerCase();

  if (lowerText.includes('today')) {
    return now;
  }
  if (lowerText.includes('tomorrow')) {
    return new Date(now.getTime() + 24 * 60 * 60 * 1000);
  }

  const parsed = new Date(dateText);
  if (!isNaN(parsed.getTime())) {
    if (parsed < now) {
      parsed.setFullYear(now.getFullYear() + 1);
    }
    return parsed;
  }

  return new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
}

module.exports = { scrapeEventbrite, generateContentHash };
