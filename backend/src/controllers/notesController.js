const { v4: uuidv4 } = require('uuid');
const Note = require('../models/Note');
const User = require('../models/User');
const Activity = require('../models/Activity');
const { generateNoteSummary } = require('../services/aiService');


const todayStr = () => new Date().toISOString().split('T')[0];

const bumpActivity = async (userId, field) => {
  await Activity.findOneAndUpdate(
    { user: userId, date: todayStr() },
    { $inc: { [field]: 1 } },
    { upsert: true, new: true }
  );
};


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

    if (q && q.trim()) {
      filter.$text = { $search: q.trim() };
    }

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
        .select('-content')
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

    delete note.owner.email;

    res.json({ success: true, data: note });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};


const getInsights = async (req, res) => {
  try {
    const userId = req.user._id;

    const allNotes = await Note.find({ owner: userId, isArchived: false })
      .select('title tags updatedAt createdAt aiSummary wordCount')
      .lean();

    const totalNotes = allNotes.length;

    const recentNotes = [...allNotes]
      .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
      .slice(0, 5)
      .map((n) => ({ _id: n._id, title: n.title, updatedAt: n.updatedAt }));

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

    const user = await User.findById(userId).select('aiUsageCount').lean();
    const aiUsageCount = user?.aiUsageCount || 0;
    const notesWithAI = allNotes.filter((n) => n.aiSummary).length;

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
    const sevenDaysAgoStr = sevenDaysAgo.toISOString().split('T')[0];

    const activities = await Activity.find({
      user: userId,
      date: { $gte: sevenDaysAgoStr },
    })
      .sort({ date: 1 })
      .lean();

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
