const mongoose = require('mongoose');

const subscriptionSchema = new mongoose.Schema({
  email: {
    type: String,
    required: true,
    trim: true,
    lowercase: true
  },
  consent: {
    type: Boolean,
    required: true,
    default: false
  },
  eventId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Event',
    required: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

subscriptionSchema.index({ email: 1 });
subscriptionSchema.index({ eventId: 1 });

module.exports = mongoose.model('Subscription', subscriptionSchema);
