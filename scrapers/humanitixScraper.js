const axios = require('axios');
const cheerio = require('cheerio');
const crypto = require('crypto');

const HUMANITIX_SYDNEY_URL = 'https://www.humanitix.com/au/events/sydney';

function generateContentHash(event) {
  const content = `${event.title}|${event.dateTime}|${event.venueName}|${event.description}`;
  return crypto.createHash('md5').update(content).digest('hex');
}

async function scrapeHumanitix() {
  console.log('Starting Humanitix scraper...');
  const events = [];

  try {
    const response = await axios.get(HUMANITIX_SYDNEY_URL, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5'
      },
      timeout: 30000
    });

    const $ = cheerio.load(response.data);

    $('[class*="EventCard"], [class*="event-card"], article, .event-listing').each((index, element) => {
      try {
        const $el = $(element);
        
        const title = $el.find('h2, h3, [class*="title"]').first().text().trim();
        const dateText = $el.find('[class*="date"], time').first().text().trim();
        const venue = $el.find('[class*="venue"], [class*="location"]').first().text().trim();
        const link = $el.find('a[href*="humanitix"]').first().attr('href');
        const image = $el.find('img').first().attr('src');
        const description = $el.find('[class*="description"], p').first().text().trim();
        const price = $el.find('[class*="price"]').first().text().trim();

        if (title && link) {
          const fullUrl = link.startsWith('http') ? link : `https://www.humanitix.com${link}`;
          
          let dateTime = new Date();
          if (dateText) {
            try {
              dateTime = parseHumanitixDate(dateText);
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
            description: description || (price ? `${price}` : ''),
            category: 'Event',
            tags: ['humanitix'],
            imageUrl: image || '',
            sourceWebsite: 'Humanitix',
            originalUrl: fullUrl.split('?')[0],
            lastScrapedAt: new Date()
          };

          event.contentHash = generateContentHash(event);
          events.push(event);
        }
      } catch (err) {
        console.error('Error parsing Humanitix event:', err.message);
      }
    });

    $('script[type="application/ld+json"]').each((i, script) => {
      try {
        const json = JSON.parse($(script).html());
        const items = Array.isArray(json) ? json : [json];
        
        items.forEach(item => {
          if (item['@type'] === 'Event') {
            const event = {
              title: item.name,
              dateTime: new Date(item.startDate),
              endDateTime: item.endDate ? new Date(item.endDate) : null,
              venueName: item.location?.name || 'Sydney',
              venueAddress: item.location?.address?.streetAddress || '',
              city: 'Sydney',
              description: item.description || '',
              category: 'Event',
              tags: ['humanitix'],
              imageUrl: item.image || '',
              sourceWebsite: 'Humanitix',
              originalUrl: item.url,
              lastScrapedAt: new Date()
            };
            event.contentHash = generateContentHash(event);
            
            if (!events.find(e => e.originalUrl === event.originalUrl)) {
              events.push(event);
            }
          }
        });
      } catch (e) {
      }
    });

    console.log(`Humanitix: Found ${events.length} events`);
  } catch (error) {
    console.error('Error scraping Humanitix:', error.message);
  }

  return events;
}

function parseHumanitixDate(dateText) {
  const now = new Date();
  
  const parsed = new Date(dateText);
  if (!isNaN(parsed.getTime())) {
    return parsed;
  }

  const lowerText = dateText.toLowerCase();
  if (lowerText.includes('today')) return now;
  if (lowerText.includes('tomorrow')) {
    return new Date(now.getTime() + 24 * 60 * 60 * 1000);
  }

  return new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
}

module.exports = { scrapeHumanitix };
