const axios = require('axios');
const cheerio = require('cheerio');
const crypto = require('crypto');

const MEETUP_SYDNEY_URL = 'https://www.meetup.com/find/?location=au--sydney&source=EVENTS';


function generateContentHash(event) {
  const content = `${event.title}|${event.dateTime}|${event.venueName}|${event.description}`;
  return crypto.createHash('md5').update(content).digest('hex');
}

async function scrapeMeetup() {
  console.log('Starting Meetup scraper...');
  const events = [];

  try {
    const response = await axios.get(MEETUP_SYDNEY_URL, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5'
      },
      timeout: 30000
    });

    const $ = cheerio.load(response.data);

    $('[data-element-name="event-card"], .eventCard, [class*="eventCard"], article').each((index, element) => {
      try {
        const $el = $(element);
        
        const title = $el.find('h2, h3, [data-testid="event-title"]').first().text().trim();
        const dateText = $el.find('time, [datetime], [class*="date"]').first().text().trim();
        const venue = $el.find('[class*="venue"], [class*="location"]').first().text().trim();
        const link = $el.find('a[href*="meetup.com/"]').first().attr('href');
        const image = $el.find('img').first().attr('src');
        const description = $el.find('[class*="description"], p').first().text().trim();
        const groupName = $el.find('[class*="group"], [class*="organizer"]').first().text().trim();

        if (title && link) {
          const fullUrl = link.startsWith('http') ? link : `https://www.meetup.com${link}`;
          
          let dateTime = new Date();
          if (dateText) {
            try {
              dateTime = parseMeetupDate(dateText);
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
            description: description || groupName || '',
            category: 'Meetup',
            tags: ['meetup', 'networking'],
            imageUrl: image || '',
            sourceWebsite: 'Meetup',
            originalUrl: fullUrl.split('?')[0],
            lastScrapedAt: new Date()
          };

          event.contentHash = generateContentHash(event);
          events.push(event);
        }
      } catch (err) {
        console.error('Error parsing Meetup event:', err.message);
      }
    });

    $('script[type="application/ld+json"]').each((i, script) => {
      try {
        const json = JSON.parse($(script).html());
        const eventItems = Array.isArray(json) ? json : [json];
        
        eventItems.forEach(item => {
          if (item['@type'] === 'Event') {
            const event = {
              title: item.name,
              dateTime: new Date(item.startDate),
              endDateTime: item.endDate ? new Date(item.endDate) : null,
              venueName: item.location?.name || 'Sydney',
              venueAddress: item.location?.address?.streetAddress || '',
              city: 'Sydney',
              description: item.description || '',
              category: 'Meetup',
              tags: ['meetup'],
              imageUrl: item.image || '',
              sourceWebsite: 'Meetup',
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

    console.log(`Meetup: Found ${events.length} events`);
  } catch (error) {
    console.error('Error scraping Meetup:', error.message);
  }

  return events;
}

function parseMeetupDate(dateText) {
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

module.exports = { scrapeMeetup };
