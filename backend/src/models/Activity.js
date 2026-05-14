const mongoose = require('mongoose');

const activitySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    date: {
      type: String, // YYYY-MM-DD
      required: true,
    },
    notesCreated: { type: Number, default: 0 },
    notesEdited: { type: Number, default: 0 },
    aiRequests: { type: Number, default: 0 },
  },
  { timestamps: true }
);

activitySchema.index({ user: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('Activity', activitySchema);
