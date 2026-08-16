const express = require('express');
const { body, query, param, validationResult } = require('express-validator');
const pool = require('../db');

const router = express.Router();

// ─── Helper: send validation errors ─────────────────────────────────────────

function validate(req, res) {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        res.status(422).json({ errors: errors.array() });
        return false;
    }
    return true;
}

// ─── GET /posts ───────────────────────────────────────────────────────────────
// Query params: ?search=, ?limit=, ?offset=, ?sort=created_at&order=desc

router.get('/', [
    query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('limit must be an integer between 1 and 100'),
    query('offset').optional().isInt({ min: 0 }).withMessage('offset must be a non-negative integer'),
    query('order').optional().isIn(['asc', 'desc']).withMessage('order must be asc or desc'),
    query('sort').optional().isIn(['created_at', 'id']).withMessage('sort must be created_at or id'),
], async (req, res) => {
    if (!validate(req, res)) return;

    const limit  = parseInt(req.query.limit)  || 10;
    const offset = parseInt(req.query.offset) || 0;
    const search = req.query.search           || null;
    const sort   = req.query.sort             || 'created_at';
    const order  = (req.query.order || 'desc').toUpperCase();

    try {
        let sql = `
            SELECT p.id, p.content, p.created_at, p.updated_at,
                   u.name AS author_name, u.username AS author_username
            FROM posts p
            JOIN users u ON u.id = p.user_id
            WHERE p.under_review_at IS NULL AND p.removed_at IS NULL
        `;
        const params = [];

        if (search) {
            sql += ' AND p.content LIKE ?';
            params.push(`%${search}%`);
        }

        sql += ` ORDER BY p.${sort} ${order} LIMIT ? OFFSET ?`;
        params.push(limit, offset);

        const [rows] = await pool.query(sql, params);

        // Total count for pagination info
        let countSql = `
            SELECT COUNT(*) AS total FROM posts p
            WHERE p.under_review_at IS NULL AND p.removed_at IS NULL
        `;
        const countParams = [];
        if (search) {
            countSql += ' AND p.content LIKE ?';
            countParams.push(`%${search}%`);
        }
        const [[{ total }]] = await pool.query(countSql, countParams);

        res.json({ total, limit, offset, data: rows });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ─── GET /posts/:id ───────────────────────────────────────────────────────────

router.get('/:id', [
    param('id').isInt({ min: 1 }).withMessage('id must be a positive integer'),
], async (req, res) => {
    if (!validate(req, res)) return;

    try {
        const [[post]] = await pool.query(`
            SELECT p.id, p.content, p.created_at, p.updated_at,
                   u.name AS author_name, u.username AS author_username,
                   COUNT(DISTINCT l.id) AS like_count,
                   COUNT(DISTINCT c.id) AS comment_count
            FROM posts p
            JOIN users u ON u.id = p.user_id
            LEFT JOIN likes l ON l.post_id = p.id
            LEFT JOIN comments c ON c.post_id = p.id
            WHERE p.id = ? AND p.under_review_at IS NULL AND p.removed_at IS NULL
            GROUP BY p.id
        `, [req.params.id]);

        if (!post) return res.status(404).json({ error: 'Post not found.' });

        res.json(post);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ─── POST /posts ──────────────────────────────────────────────────────────────

router.post('/', [
    body('user_id')
        .notEmpty().withMessage('user_id is required.')
        .isInt({ min: 1 }).withMessage('user_id must be a positive integer.'),
    body('content')
        .notEmpty().withMessage('content is required.')
        .isString().withMessage('content must be a string.')
        .isLength({ min: 1, max: 5000 }).withMessage('content must be between 1 and 5000 characters.'),
], async (req, res) => {
    if (!validate(req, res)) return;

    const { user_id, content } = req.body;

    try {
        // Check user exists
        const [[user]] = await pool.query('SELECT id FROM users WHERE id = ?', [user_id]);
        if (!user) return res.status(404).json({ error: 'User not found.' });

        const [result] = await pool.query(
            'INSERT INTO posts (user_id, content, created_at, updated_at) VALUES (?, ?, NOW(), NOW())',
            [user_id, content]
        );

        const [[newPost]] = await pool.query('SELECT * FROM posts WHERE id = ?', [result.insertId]);
        res.status(201).json(newPost);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ─── PUT /posts/:id ───────────────────────────────────────────────────────────

router.put('/:id', [
    param('id').isInt({ min: 1 }).withMessage('id must be a positive integer.'),
    body('content')
        .notEmpty().withMessage('content is required.')
        .isString().withMessage('content must be a string.')
        .isLength({ min: 1, max: 5000 }).withMessage('content must be between 1 and 5000 characters.'),
], async (req, res) => {
    if (!validate(req, res)) return;

    try {
        const [[post]] = await pool.query('SELECT id FROM posts WHERE id = ? AND removed_at IS NULL', [req.params.id]);
        if (!post) return res.status(404).json({ error: 'Post not found.' });

        await pool.query(
            'UPDATE posts SET content = ?, updated_at = NOW() WHERE id = ?',
            [req.body.content, req.params.id]
        );

        const [[updated]] = await pool.query('SELECT * FROM posts WHERE id = ?', [req.params.id]);
        res.json(updated);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ─── DELETE /posts/:id ────────────────────────────────────────────────────────

router.delete('/:id', [
    param('id').isInt({ min: 1 }).withMessage('id must be a positive integer.'),
], async (req, res) => {
    if (!validate(req, res)) return;

    try {
        const [[post]] = await pool.query('SELECT id FROM posts WHERE id = ?', [req.params.id]);
        if (!post) return res.status(404).json({ error: 'Post not found.' });

        await pool.query('DELETE FROM posts WHERE id = ?', [req.params.id]);
        res.status(200).json({ message: 'Post deleted successfully.' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
