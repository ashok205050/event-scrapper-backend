const express = require('express');
const router = express.Router();
const Subscription = require('../models/Subscription');
const Event = require('../models/Event');

router.post('/', async (req, res) => {
  try {
    const { email, consent, eventId } = req.body;
    
    if (!email || !eventId) {
      return res.status(400).json({ message: 'Email and event ID are required' });
    }
    
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ message: 'Invalid email format' });
    }
    
    const event = await Event.findById(eventId);
    if (!event) {
      return res.status(404).json({ message: 'Event not found' });
    }
    
    const subscription = await Subscription.create({
      email,
      consent: consent || false,
      eventId
    });
    
    res.status(201).json({
      message: 'Subscription saved successfully',
      subscription,
      redirectUrl: event.originalUrl
    });
  } catch (error) {
    console.error('Error creating subscription:', error);
    res.status(500).json({ message: 'Error saving subscription', error: error.message });
  }
});

router.get('/', async (req, res) => {
  try {
    const subscriptions = await Subscription.find()
      .populate('eventId', 'title dateTime')
      .sort({ createdAt: -1 });
    
    res.json(subscriptions);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching subscriptions', error: error.message });
  }
});

module.exports = router;
