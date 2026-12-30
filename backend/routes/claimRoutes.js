
const express = require('express');
const mongoose = require('mongoose');
const Claim = require('../models/Claim');
const Report = require('../models/Report');
const Notification = require('../models/Notification');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();
router.use(protect);

async function notify(user, title, message, reportId) {
  try {
    await Notification.create({
      user,
      title,
      message,
      type: 'Claim',
      relatedReport: reportId,
      isRead: false,
    });
  } catch (error) {
    console.error('Claim notification error:', error.message);
  }
}

// Submit a claim request
router.post('/', async (req, res) => {
  try {
    const { reportId, message, identifyingDetails, contactInfo } = req.body;

    if (!mongoose.isValidObjectId(reportId)) {
      return res.status(400).json({
        success: false,
        message: 'Valid report ID is required.',
      });
    }

    for (const [field, value] of Object.entries({
      message,
      identifyingDetails,
      contactInfo,
    })) {
      if (typeof value !== 'string' || !value.trim()) {
        return res.status(400).json({
          success: false,
          message: `${field} is required.`,
        });
      }
    }

    if (
      message.trim().length > 1500 ||
      identifyingDetails.trim().length > 1500 ||
      contactInfo.trim().length > 250
    ) {
      return res.status(400).json({
        success: false,
        message: 'One or more fields are too long.',
      });
    }

    const report = await Report.findById(reportId);

    if (!report || report.status !== 'Active') {
      return res.status(404).json({
        success: false,
        message: 'This report is no longer available.',
      });
    }

    if (String(report.user) === String(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'You cannot submit a request on your own report.',
      });
    }

    if (report.claimInProgress) {
      return res.status(409).json({
        success: false,
        message: 'A claim has already been accepted for this item.',
      });
    }

    // Prevent duplicate requests for the same item
    const duplicate = await Claim.findOne({
      report: report._id,
      claimant: req.user._id,
    }).sort({ createdAt: -1 });

    if (duplicate) {
      const statusMessage =
        duplicate.status === 'Pending'
          ? 'You already have a pending request for this item.'
          : duplicate.status === 'Accepted'
            ? 'Your request for this item has already been accepted.'
            : 'You have already submitted a request for this item and it was rejected.';

      return res.status(409).json({
        success: false,
        code: 'DUPLICATE_CLAIM',
        status: duplicate.status,
        claimId: duplicate._id,
        message: statusMessage,
      });
    }

    const claim = await Claim.create({
      report: report._id,
      owner: report.user,
      claimant: req.user._id,
      message: message.trim(),
      identifyingDetails: identifyingDetails.trim(),
      contactInfo: contactInfo.trim(),
    });

    await notify(
      report.user,
      'New claim request',
      `A user has sent a request about your ${report.type.toLowerCase()} report: ${report.itemName}.`,
      report._id
    );

    return res.status(201).json({
      success: true,
      message: 'Request submitted successfully.',
      claim,
    });
  } catch (error) {
    console.error('Create claim error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Could not submit request.',
    });
  }
});

// My submitted requests
router.get('/my', async (req, res) => {
  try {
    const claims = await Claim.find({
      claimant: req.user._id,
    })
      .populate('report', 'type itemName category location status imageUrl')
      .populate('owner', 'name')
      .sort({ createdAt: -1 });

    return res.json({
      success: true,
      claims,
    });
  } catch (error) {
    console.error('My claims error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Could not load your requests.',
    });
  }
});

// Received requests
router.get('/received', async (req, res) => {
  try {
    const claims = await Claim.find({
      owner: req.user._id,
    })
      .populate('report', 'type itemName category location status imageUrl')
      .populate('claimant', 'name')
      .sort({ createdAt: -1 });

    return res.json({
      success: true,
      claims,
    });
  } catch (error) {
    console.error('Received claims error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Could not load received requests.',
    });
  }
});

// Request details
router.get('/:id', async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid request ID.',
      });
    }

    const claim = await Claim.findById(req.params.id)
      .populate('report', 'type itemName category location status')
      .populate('owner', 'name email')
      .populate('claimant', 'name email');

    if (!claim) {
      return res.status(404).json({
        success: false,
        message: 'Request not found.',
      });
    }

    if (!claim.owner || !claim.claimant) {
      return res.status(410).json({
        success: false,
        message: 'User information is no longer available.',
      });
    }

    const isOwner =
      String(claim.owner._id) === String(req.user._id);

    const isClaimant =
      String(claim.claimant._id) === String(req.user._id);

    if (!isOwner && !isClaimant) {
      return res.status(403).json({
        success: false,
        message: 'Access denied.',
      });
    }

    const response = claim.toObject();

    if (claim.status === 'Accepted') {
      response.contactExchange = {
        claimantContact: claim.contactInfo,
        ownerEmail: claim.owner.email,
      };
    }

    if (!isOwner) {
      response.identifyingDetails = undefined;
    }

    if (!isClaimant) {
      response.contactInfo = undefined;
    }

    return res.json({
      success: true,
      claim: response,
    });
  } catch (error) {
    console.error('Claim detail error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Could not load request details.',
    });
  }
});

// Accept request
router.patch('/:id/accept', async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid request ID.',
      });
    }

    const claim = await Claim.findOne({
      _id: req.params.id,
      owner: req.user._id,
      status: 'Pending',
    });

    if (!claim) {
      return res.status(404).json({
        success: false,
        message: 'Pending request not found.',
      });
    }

    // Lock the report to prevent another accepted request
    const report = await Report.findOneAndUpdate(
      {
        _id: claim.report,
        user: req.user._id,
        status: 'Active',
        claimInProgress: { $ne: true },
      },
      {
        $set: { claimInProgress: true },
      },
      { new: true }
    );

    if (!report) {
      return res.status(409).json({
        success: false,
        message: 'This item already has an accepted request or is no longer active.',
      });
    }

    const accepted = await Claim.findOneAndUpdate(
      {
        _id: claim._id,
        owner: req.user._id,
        status: 'Pending',
      },
      {
        $set: { status: 'Accepted' },
      },
      { new: true }
    );

    if (!accepted) {
      await Report.updateOne(
        { _id: report._id },
        { $set: { claimInProgress: false } }
      );

      return res.status(409).json({
        success: false,
        message: 'This request has already been processed.',
      });
    }

    // Reject other pending requests for this item
    await Claim.updateMany(
      {
        report: report._id,
        _id: { $ne: accepted._id },
        status: 'Pending',
      },
      {
        $set: {
          status: 'Rejected',
          rejectionReason: 'Another request was accepted.',
        },
      }
    );

    await notify(
      accepted.claimant,
      'Claim accepted',
      `Your request for ${report.itemName} was accepted. Open My Claims to view contact details.`,
      report._id
    );

    return res.json({
      success: true,
      message: 'Request accepted.',
      claim: accepted,
    });
  } catch (error) {
    console.error('Accept claim error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Could not accept request.',
    });
  }
});

// Reject request
router.patch('/:id/reject', async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid request ID.',
      });
    }

    const reason =
      typeof req.body.reason === 'string'
        ? req.body.reason.trim().slice(0, 500)
        : '';

    const claim = await Claim.findOneAndUpdate(
      {
        _id: req.params.id,
        owner: req.user._id,
        status: 'Pending',
      },
      {
        $set: {
          status: 'Rejected',
          rejectionReason: reason,
        },
      },
      { new: true }
    );

    if (!claim) {
      return res.status(404).json({
        success: false,
        message: 'Pending request not found.',
      });
    }

    const report = await Report.findById(claim.report)
      .select('itemName');

    await notify(
      claim.claimant,
      'Claim request update',
      `Your request for ${report?.itemName || 'an item'} was not accepted.`,
      claim.report
    );

    return res.json({
      success: true,
      message: 'Request rejected.',
      claim,
    });
  } catch (error) {
    console.error('Reject claim error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Could not reject request.',
    });
  }
});

module.exports = router;
