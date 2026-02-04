const express = require('express');
const router = express.Router();
const Event = require('../models/Event');
const { isAuthenticated } = require('../middleware/auth');

router.get('/', async (req, res) => {
  try {
    const { city, keyword, startDate, endDate, status, page = 1, limit = 20 } = req.query;
    
    const query = {};
    
    query.city = city || 'Sydney';
    
    if (status) {
      query.status = status;
    } else {
      query.status = { $ne: 'inactive' };
    }
    
    if (!req.query.showPast) {
      query.dateTime = { $gte: new Date() };
    }
    
    if (keyword) {
      query.$or = [
        { title: { $regex: keyword, $options: 'i' } },
        { description: { $regex: keyword, $options: 'i' } },
        { venueName: { $regex: keyword, $options: 'i' } }
      ];
    }
    
    if (startDate || endDate) {
      query.dateTime = query.dateTime || {};
      if (startDate) {
        query.dateTime.$gte = new Date(startDate);
      }
      if (endDate) {
        query.dateTime.$lte = new Date(endDate);
      }
    }
    
    const skip = (parseInt(page) - 1) * parseInt(limit);
    
    const events = await Event.find(query)
      .sort({ dateTime: 1 })
      .skip(skip)
      .limit(parseInt(limit));
    
    const total = await Event.countDocuments(query);
    
    res.json({
      events,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching events:', error);
    res.status(500).json({ message: 'Error fetching events', error: error.message });
  }
});

router.get('/dashboard', isAuthenticated, async (req, res) => {
  try {
    const { city, keyword, startDate, endDate, status, page = 1, limit = 50 } = req.query;
    
    const query = {};
    
    if (city) query.city = city;
    if (status) query.status = status;
    
    if (keyword) {
      query.$or = [
        { title: { $regex: keyword, $options: 'i' } },
        { description: { $regex: keyword, $options: 'i' } },
        { venueName: { $regex: keyword, $options: 'i' } }
      ];
    }
    
    if (startDate || endDate) {
      query.dateTime = {};
      if (startDate) query.dateTime.$gte = new Date(startDate);
      if (endDate) query.dateTime.$lte = new Date(endDate);
    }
    
    const skip = (parseInt(page) - 1) * parseInt(limit);
    
    const events = await Event.find(query)
      .populate('importedBy', 'name email')
      .sort({ dateTime: 1 })
      .skip(skip)
      .limit(parseInt(limit));
    
    const total = await Event.countDocuments(query);
    
    const statusCounts = await Event.aggregate([
      { $match: city ? { city } : {} },
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ]);
    
    res.json({
      events,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      },
      statusCounts: statusCounts.reduce((acc, s) => {
        acc[s._id] = s.count;
        return acc;
      }, {})
    });
  } catch (error) {
    console.error('Error fetching dashboard events:', error);
    res.status(500).json({ message: 'Error fetching events', error: error.message });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const event = await Event.findById(req.params.id).populate('importedBy', 'name email');
    
    if (!event) {
      return res.status(404).json({ message: 'Event not found' });
    }
    
    res.json(event);
  } catch (error) {
    console.error('Error fetching event:', error);
    res.status(500).json({ message: 'Error fetching event', error: error.message });
  }
});

router.patch('/:id/import', isAuthenticated, async (req, res) => {
  try {
    const { importNotes } = req.body;
    
    const event = await Event.findByIdAndUpdate(
      req.params.id,
      {
        status: 'imported',
        importedAt: new Date(),
        importedBy: req.user._id,
        importNotes: importNotes || ''
      },
      { new: true }
    ).populate('importedBy', 'name email');
    
    if (!event) {
      return res.status(404).json({ message: 'Event not found' });
    }
    
    res.json(event);
  } catch (error) {
    console.error('Error importing event:', error);
    res.status(500).json({ message: 'Error importing event', error: error.message });
  }
});

router.get('/meta/cities', async (req, res) => {
  try {
    const cities = await Event.distinct('city');
    res.json(cities);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching cities', error: error.message });
  }
});

module.exports = router;
