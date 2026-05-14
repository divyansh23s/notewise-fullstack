const { v4: uuidv4 } = require('uuid');
const Note = require('../models/Note');
const User = require('../models/User');
const Activity = require('../models/Activity');
const { generateNoteSummary } = require('../services/aiService');

// ─── helpers ────────────────────────────────────────────────────────────────

const todayStr = () => new Date().toISOString().split('T')[0];

const bumpActivity = async (userId, field) => {
  await Activity.findOneAndUpdate(
    { user: userId, date: todayStr() },
    { $inc: { [field]: 1 } },
    { upsert: true, new: true }
  );
};

// ─── GET /notes ──────────────────────────────────────────────────────────────

const getNotes = async (req, res) => {
  try {
    const {
      q,
      tags,
      category,
      archived = 'false',
      sort = 'updatedAt',
      order = 'desc',
      page = 1,
      limit = 20,
    } = req.query;

    const filter = {
      owner: req.user._id,
      isArchived: archived === 'true',
    };

    // Full-text search
    if (q && q.trim()) {
      filter.$text = { $search: q.trim() };
    }

    // Tag filter (comma-separated or array)
    if (tags) {
      const tagList = Array.isArray(tags)
        ? tags
        : tags.split(',').map((t) => t.trim()).filter(Boolean);
      if (tagList.length) filter.tags = { $in: tagList };
    }

    if (category) filter.category = category.trim();

    const sortObj = { [sort]: order === 'asc' ? 1 : -1 };
    const skip = (Number(page) - 1) * Number(limit);

    const [notes, total] = await Promise.all([
      Note.find(filter)
        .sort(sortObj)
        .skip(skip)
        .limit(Number(limit))
        .select('-content') // list view: omit heavy content
        .lean(),
      Note.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: notes,
      pagination: {
        total,
        page: Number(page),
        limit: Number(limit),
        pages: Math.ceil(total / Number(limit)),
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── GET /notes/:id ──────────────────────────────────────────────────────────

const getNoteById = async (req, res) => {
  try {
    const note = await Note.findOne({
      _id: req.params.id,
      owner: req.user._id,
    });
    if (!note)
      return res
        .status(404)
        .json({ success: false, message: 'Note not found.' });

    res.json({ success: true, data: note });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── POST /notes ─────────────────────────────────────────────────────────────

const createNote = async (req, res) => {
  try {
    const { title, content, tags, category } = req.body;

    const note = await Note.create({
      title: title || 'Untitled Note',
      content: content || '',
      tags: tags || [],
      category: category || 'General',
      owner: req.user._id,
    });

    await bumpActivity(req.user._id, 'notesCreated');

    res.status(201).json({ success: true, data: note });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── PATCH /notes/:id ────────────────────────────────────────────────────────

const updateNote = async (req, res) => {
  try {
    const allowed = ['title', 'content', 'tags', 'category', 'isArchived', 'isPublic'];
    const updates = {};
    allowed.forEach((k) => {
      if (req.body[k] !== undefined) updates[k] = req.body[k];
    });

    const note = await Note.findOneAndUpdate(
      { _id: req.params.id, owner: req.user._id },
      updates,
      { new: true, runValidators: true }
    );

    if (!note)
      return res
        .status(404)
        .json({ success: false, message: 'Note not found.' });

    await bumpActivity(req.user._id, 'notesEdited');

    res.json({ success: true, data: note });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── DELETE /notes/:id ───────────────────────────────────────────────────────

const deleteNote = async (req, res) => {
  try {
    const note = await Note.findOneAndDelete({
      _id: req.params.id,
      owner: req.user._id,
    });

    if (!note)
      return res
        .status(404)
        .json({ success: false, message: 'Note not found.' });

    res.json({ success: true, message: 'Note deleted.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── POST /notes/:id/generate-summary ────────────────────────────────────────

const generateSummary = async (req, res) => {
  try {
    const note = await Note.findOne({
      _id: req.params.id,
      owner: req.user._id,
    });

    if (!note)
      return res
        .status(404)
        .json({ success: false, message: 'Note not found.' });

    if (!note.content || note.content.trim().length < 10) {
      return res.status(400).json({
        success: false,
        message: 'Note content is too short to summarise. Add more text first.',
      });
    }

    const result = await generateNoteSummary(note.title, note.content);

    note.aiSummary = {
      summary: result.summary,
      actionItems: result.actionItems,
      suggestedTitle: result.suggestedTitle,
      generatedAt: new Date(),
    };

    await note.save();

    // Update AI usage counters
    await User.findByIdAndUpdate(req.user._id, { $inc: { aiUsageCount: 1 } });
    await bumpActivity(req.user._id, 'aiRequests');

    res.json({
      success: true,
      data: {
        summary: result.summary,
        action_items: result.actionItems,
        suggested_title: result.suggestedTitle,
        note,
      },
    });
  } catch (err) {
    if (err.message && err.message.includes('JSON')) {
      return res.status(502).json({
        success: false,
        message: 'AI returned an unexpected response. Please try again.',
      });
    }
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── POST /notes/:id/share ────────────────────────────────────────────────────

const shareNote = async (req, res) => {
  try {
    const note = await Note.findOne({
      _id: req.params.id,
      owner: req.user._id,
    });

    if (!note)
      return res
        .status(404)
        .json({ success: false, message: 'Note not found.' });

    if (!note.shareId) {
      note.shareId = uuidv4();
    }
    note.isPublic = true;
    await note.save();

    const shareUrl = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/shared/${note.shareId}`;

    res.json({ success: true, shareId: note.shareId, shareUrl });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── DELETE /notes/:id/share (unshare) ───────────────────────────────────────

const unshareNote = async (req, res) => {
  try {
    const note = await Note.findOneAndUpdate(
      { _id: req.params.id, owner: req.user._id },
      { isPublic: false, shareId: null },
      { new: true }
    );

    if (!note)
      return res
        .status(404)
        .json({ success: false, message: 'Note not found.' });

    res.json({ success: true, message: 'Note is now private.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── GET /shared/:shareId (public) ───────────────────────────────────────────

const getSharedNote = async (req, res) => {
  try {
    const note = await Note.findOne({
      shareId: req.params.shareId,
      isPublic: true,
    })
      .populate('owner', 'name')
      .lean();

    if (!note)
      return res.status(404).json({
        success: false,
        message: 'Shared note not found or no longer public.',
      });

    // Strip sensitive fields
    delete note.owner.email;

    res.json({ success: true, data: note });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── GET /insights ────────────────────────────────────────────────────────────

const getInsights = async (req, res) => {
  try {
    const userId = req.user._id;

    // Get all user notes (lightweight)
    const allNotes = await Note.find({ owner: userId, isArchived: false })
      .select('title tags updatedAt createdAt aiSummary wordCount')
      .lean();

    const totalNotes = allNotes.length;

    // Recently edited (last 5)
    const recentNotes = [...allNotes]
      .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
      .slice(0, 5)
      .map((n) => ({ _id: n._id, title: n.title, updatedAt: n.updatedAt }));

    // Most-used tags
    const tagCount = {};
    allNotes.forEach((n) =>
      (n.tags || []).forEach((t) => {
        tagCount[t] = (tagCount[t] || 0) + 1;
      })
    );
    const topTags = Object.entries(tagCount)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([tag, count]) => ({ tag, count }));

    // AI usage
    const user = await User.findById(userId).select('aiUsageCount').lean();
    const aiUsageCount = user?.aiUsageCount || 0;
    const notesWithAI = allNotes.filter((n) => n.aiSummary).length;

    // Weekly activity (last 7 days)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
    const sevenDaysAgoStr = sevenDaysAgo.toISOString().split('T')[0];

    const activities = await Activity.find({
      user: userId,
      date: { $gte: sevenDaysAgoStr },
    })
      .sort({ date: 1 })
      .lean();

    // Build a full 7-day map
    const weeklyActivity = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];
      const found = activities.find((a) => a.date === dateStr);
      weeklyActivity.push({
        date: dateStr,
        notesCreated: found?.notesCreated || 0,
        notesEdited: found?.notesEdited || 0,
        aiRequests: found?.aiRequests || 0,
      });
    }

    // Total word count
    const totalWords = allNotes.reduce((s, n) => s + (n.wordCount || 0), 0);

    res.json({
      success: true,
      data: {
        totalNotes,
        totalWords,
        recentNotes,
        topTags,
        aiUsageCount,
        notesWithAI,
        weeklyActivity,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = {
  getNotes,
  getNoteById,
  createNote,
  updateNote,
  deleteNote,
  generateSummary,
  shareNote,
  unshareNote,
  getSharedNote,
  getInsights,
};
