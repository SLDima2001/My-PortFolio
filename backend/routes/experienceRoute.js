import express from 'express';
import { Experience } from '../models/Experience.js';
import authMiddleware from '../middleware/authMiddleware.js';

const router = express.Router();

/**
 * Normalizes comma- or newline-separated strings into a trimmed array of non-empty items.
 */
function normalizeList(value, separator = ',') {
    if (Array.isArray(value)) {
        return value.map((item) => String(item).trim()).filter(Boolean);
    }
    if (typeof value === 'string') {
        const pattern = separator === '\n' ? /\r?\n/ : ',';
        return value.split(pattern).map((item) => item.trim()).filter(Boolean);
    }
    return [];
}

/**
 * GET /experiences (Public)
 * Returns visible work experiences in configured display order.
 */
router.get('/', async (req, res) => {
    try {
        const experiences = await Experience.find({ isVisible: true })
            .sort({ order: 1, createdAt: -1 })
            .lean();
        res.json(experiences);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

/**
 * GET /experiences/admin (Protected)
 * Returns all work experiences (including hidden) for admin management.
 */
router.get('/admin', authMiddleware, async (req, res) => {
    try {
        const experiences = await Experience.find()
            .sort({ order: 1, createdAt: -1 })
            .lean();
        res.json(experiences);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

/**
 * PUT /experiences/reorder (Protected)
 * Persists custom display order from an array of experience IDs.
 */
router.put('/reorder', authMiddleware, async (req, res) => {
    try {
        const { orderedIds } = req.body;
        if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
            return res.status(400).json({ message: 'orderedIds must be a non-empty array' });
        }

        const operations = orderedIds.map((id, index) => ({
            updateOne: {
                filter: { _id: id },
                update: { $set: { order: index } },
            },
        }));

        await Experience.bulkWrite(operations);
        const updated = await Experience.find().sort({ order: 1, createdAt: -1 }).lean();
        res.json(updated);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
});

/**
 * POST /experiences (Protected)
 * Creates a new work experience entry.
 */
router.post('/', authMiddleware, async (req, res) => {
    try {
        const {
            role,
            company,
            location = '',
            employmentType = 'Full-time',
            startDate,
            endDate = '',
            isCurrent = false,
            isVisible = true,
            summary = '',
            responsibilities = [],
            tech = [],
            companyUrl = '',
            order,
        } = req.body;

        if (!role || !company || !startDate) {
            return res.status(400).json({
                message: 'Role, company, and start date are required',
            });
        }

        let resolvedOrder = order;
        if (typeof resolvedOrder !== 'number' || Number.isNaN(resolvedOrder)) {
            const lastItem = await Experience.findOne().sort({ order: -1 }).select('order').lean();
            resolvedOrder = lastItem && typeof lastItem.order === 'number' ? lastItem.order + 1 : 0;
        }

        const currentFlag = isCurrent === true || isCurrent === 'true';
        const visibleFlag = isVisible === undefined ? true : (isVisible === true || isVisible === 'true');

        const newExperience = new Experience({
            role,
            company,
            location,
            employmentType,
            startDate,
            endDate: currentFlag ? '' : endDate,
            isCurrent: currentFlag,
            isVisible: visibleFlag,
            summary,
            responsibilities: normalizeList(responsibilities, '\n'),
            tech: normalizeList(tech, ','),
            companyUrl,
            order: resolvedOrder,
        });

        const savedExperience = await newExperience.save();
        res.status(201).json(savedExperience);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
});

/**
 * PUT /experiences/:id (Protected)
 * Updates an existing work experience entry.
 */
router.put('/:id', authMiddleware, async (req, res) => {
    try {
        const {
            role,
            company,
            location,
            employmentType,
            startDate,
            endDate,
            isCurrent,
            isVisible,
            summary,
            responsibilities,
            tech,
            companyUrl,
            order,
        } = req.body;

        const updateData = {};
        if (role !== undefined) updateData.role = role;
        if (company !== undefined) updateData.company = company;
        if (location !== undefined) updateData.location = location;
        if (employmentType !== undefined) updateData.employmentType = employmentType;
        if (startDate !== undefined) updateData.startDate = startDate;
        if (summary !== undefined) updateData.summary = summary;
        if (companyUrl !== undefined) updateData.companyUrl = companyUrl;
        if (typeof order === 'number' && !Number.isNaN(order)) updateData.order = order;

        if (isCurrent !== undefined) {
            const currentFlag = isCurrent === true || isCurrent === 'true';
            updateData.isCurrent = currentFlag;
            if (currentFlag) {
                updateData.endDate = '';
            } else if (endDate !== undefined) {
                updateData.endDate = endDate;
            }
        } else if (endDate !== undefined) {
            updateData.endDate = endDate;
        }

        if (isVisible !== undefined) {
            updateData.isVisible = isVisible === true || isVisible === 'true';
        }

        if (responsibilities !== undefined) {
            updateData.responsibilities = normalizeList(responsibilities, '\n');
        }

        if (tech !== undefined) {
            updateData.tech = normalizeList(tech, ',');
        }

        const updatedExperience = await Experience.findByIdAndUpdate(
            req.params.id,
            updateData,
            { new: true, runValidators: true }
        );

        if (!updatedExperience) {
            return res.status(404).json({ message: 'Work experience not found' });
        }

        res.json(updatedExperience);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
});

/**
 * PATCH /experiences/:id/visibility (Protected)
 * Sets or toggles visibility of a work experience entry.
 */
router.patch('/:id/visibility', authMiddleware, async (req, res) => {
    try {
        const existing = await Experience.findById(req.params.id);
        if (!existing) {
            return res.status(404).json({ message: 'Work experience not found' });
        }

        const hasExplicitValue = typeof req.body?.isVisible === 'boolean';
        existing.isVisible = hasExplicitValue ? req.body.isVisible : !existing.isVisible;
        await existing.save();

        res.json(existing);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
});

/**
 * DELETE /experiences/:id (Protected)
 * Deletes a work experience entry.
 */
router.delete('/:id', authMiddleware, async (req, res) => {
    try {
        const deleted = await Experience.findByIdAndDelete(req.params.id);
        if (!deleted) {
            return res.status(404).json({ message: 'Work experience not found' });
        }
        res.json({ message: 'Work experience deleted successfully' });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

export default router;
