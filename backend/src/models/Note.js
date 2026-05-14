const mongoose = require('mongoose');
const { v4: uuidv4 } = require('uuid');

const aiSummarySchema = new mongoose.Schema(
  {
    summary: { type: String, default: '' },
    actionItems: [{ type: String }],
    suggestedTitle: { type: String, default: '' },
    generatedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const noteSchema = new mongoose.Schema(
  {
    noteId: {
      type: String,
      default: () => `NOTE_${uuidv4().split('-')[0].toUpperCase()}`,
      unique: true,
    },
    title: {
      type: String,
      default: 'Untitled Note',
      maxlength: [300, 'Title cannot exceed 300 characters'],
    },
    content: {
      type: String,
      default: '',
    },
    tags: {
      type: [String],
      default: [],
      validate: {
        validator: (v) => v.length <= 20,
        message: 'A note can have at most 20 tags',
      },
    },
    category: {
      type: String,
      default: 'General',
      trim: true,
    },
    isArchived: {
      type: Boolean,
      default: false,
    },
    isPublic: {
      type: Boolean,
      default: false,
    },
    shareId: {
      type: String,
      unique: true,
      sparse: true,
      default: null,
    },
    aiSummary: {
      type: aiSummarySchema,
      default: null,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    wordCount: {
      type: Number,
      default: 0,
    },
    lastEditedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

// Indexes for fast search & filter
noteSchema.index({ owner: 1, isArchived: 1, updatedAt: -1 });
noteSchema.index({ owner: 1, tags: 1 });
noteSchema.index({ shareId: 1 });
noteSchema.index({ title: 'text', content: 'text', tags: 'text' });

// Auto-update wordCount and lastEditedAt
noteSchema.pre('save', function (next) {
  if (this.isModified('content')) {
    this.wordCount = this.content
      ? this.content.trim().split(/\s+/).filter(Boolean).length
      : 0;
    this.lastEditedAt = new Date();
  }
  next();
});

module.exports = mongoose.model('Note', noteSchema);
