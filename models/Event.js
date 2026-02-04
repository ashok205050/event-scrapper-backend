const mongoose = require('mongoose');

const eventSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true
  },
  dateTime: {
    type: Date,
    required: true
  },
  endDateTime: {
    type: Date
  },
  venueName: {
    type: String,
    trim: true
  },
  venueAddress: {
    type: String,
    trim: true
  },
  city: {
    type: String,
    default: 'Sydney',
    trim: true
  },
  description: {
    type: String,
    trim: true
  },
  category: {
    type: String,
    trim: true
  },
  tags: [{
    type: String,
    trim: true
  }],
  imageUrl: {
    type: String
  },
  sourceWebsite: {
    type: String,
    required: true
  },
  originalUrl: {
    type: String,
    required: true,
    unique: true
  },
  lastScrapedAt: {
    type: Date,
    default: Date.now
  },
  status: {
    type: String,
    enum: ['new', 'updated', 'inactive', 'imported'],
    default: 'new'
  },
  importedAt: {
    type: Date
  },
  importedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  importNotes: {
    type: String
  },
  contentHash: {
    type: String
  }
}, {
  timestamps: true
});

eventSchema.index({ city: 1, dateTime: 1 });
eventSchema.index({ status: 1 });
eventSchema.index({ originalUrl: 1 });
eventSchema.index({ title: 'text', description: 'text', venueName: 'text' });

module.exports = mongoose.model('Event', eventSchema);
