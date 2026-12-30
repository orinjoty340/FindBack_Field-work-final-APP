const express = require('express');
const mongoose = require('mongoose');
const Conversation = require('../models/Conversation');
const Report = require('../models/Report');
const { protect } = require('../middleware/authMiddleware');
const router = express.Router();
router.use(protect);
const valid = (id) => mongoose.isValidObjectId(id);
const isMember = (c, uid) => c.participants.some(p => String(p._id || p) === String(uid));

// Start or reopen a conversation connected to a report.
router.post('/start', async (req, res) => {
  try {
    const { reportId } = req.body;
    if (!valid(reportId)) return res.status(400).json({ success:false, message:'Invalid report ID.' });
    const report = await Report.findById(reportId).populate('user', 'name');
    if (!report || report.status === 'Resolved') return res.status(404).json({ success:false, message:'Active report not found.' });
    const ownerId = report.user._id;
    if (String(ownerId) === String(req.user._id)) return res.status(403).json({ success:false, message:'You cannot message yourself about your own report.' });
    let conversation = await Conversation.findOne({ report: report._id, participants: { $all: [req.user._id, ownerId], $size: 2 } });
    if (!conversation) conversation = await Conversation.create({ report: report._id, participants: [req.user._id, ownerId], messages: [] });
    res.json({ success:true, conversationId:conversation._id, report:{ id:report._id, itemName:report.itemName }, otherUser:report.user });
  } catch (e) { console.error('Start conversation:', e.message); res.status(500).json({success:false,message:'Could not start conversation.'}); }
});

router.get('/', async (req, res) => {
  try {
    const conversations = await Conversation.find({ participants:req.user._id })
      .populate('participants','name').populate('report','itemName type imageUrl status')
      .sort({ lastMessageAt:-1 }).lean();
    const result = conversations.map(c => {
      const other = c.participants.find(p => String(p._id) !== String(req.user._id));
      const last = c.messages[c.messages.length - 1];
      const unread = c.messages.filter(m => String(m.sender) !== String(req.user._id) && !(m.readBy || []).some(id => String(id) === String(req.user._id))).length;
      return { _id:c._id, otherUser:other, report:c.report, lastMessage:last || null, unread };
    });
    res.json({success:true, conversations:result});
  } catch(e) { console.error('List conversations:',e.message); res.status(500).json({success:false,message:'Could not load conversations.'}); }
});

router.get('/:id/messages', async (req,res) => {
  try {
    if (!valid(req.params.id)) return res.status(400).json({success:false,message:'Invalid conversation ID.'});
    const c = await Conversation.findById(req.params.id).populate('messages.sender','name');
    if (!c || !isMember(c,req.user._id)) return res.status(404).json({success:false,message:'Conversation not found.'});
    c.messages.forEach(m => { if (String(m.sender._id) !== String(req.user._id) && !m.readBy.some(id => String(id)===String(req.user._id))) m.readBy.push(req.user._id); });
    await c.save();
    res.json({success:true,messages:c.messages,conversation:{_id:c._id,report:c.report}});
  } catch(e) { console.error('Read messages:',e.message); res.status(500).json({success:false,message:'Could not load messages.'}); }
});

router.post('/:id/messages', async (req,res) => {
  try {
    if (!valid(req.params.id)) return res.status(400).json({success:false,message:'Invalid conversation ID.'});
    const text = typeof req.body.text === 'string' ? req.body.text.trim() : '';
    if (!text || text.length > 2000) return res.status(400).json({success:false,message:'Message must contain 1–2000 characters.'});
    const c = await Conversation.findById(req.params.id);
    if (!c || !isMember(c,req.user._id)) return res.status(404).json({success:false,message:'Conversation not found.'});
    c.messages.push({sender:req.user._id,text,readBy:[req.user._id]});
    c.lastMessageAt = new Date();
    await c.save();
    const message = c.messages[c.messages.length-1];
    res.status(201).json({success:true,message});
  } catch(e) { console.error('Send message:',e.message); res.status(500).json({success:false,message:'Could not send message.'}); }
});
module.exports = router;
