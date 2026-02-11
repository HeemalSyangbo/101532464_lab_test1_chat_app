const mongoose = require('mongoose');

const privateMessageSchema = new mongoose.Schema({
  from_user: {
    type: String,
    required: [true, 'Sender is required'],
    trim: true
  },
  to_user: {
    type: String,
    required: [true, 'Receiver is required'],
    trim: true
  },
  message: {
    type: String,
    required: [true, 'Message is required'],
    trim: true
  },
  date_sent: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('PrivateMessage', privateMessageSchema);
