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

// ─── GET /questions ───────────────────────────────────────────────────────────
// Query params: ?search=, ?limit=, ?offset=, ?sort=created_at&order=asc

router.get('/', [
    query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('limit must be between 1 and 100'),
    query('offset').optional().isInt({ min: 0 }).withMessage('offset must be a non-negative integer'),
    query('order').optional().isIn(['asc', 'desc']).withMessage('order must be asc or desc'),
    query('sort').optional().isIn(['created_at', 'id', 'body']).withMessage('sort must be created_at, id or body'),
], async (req, res) => {
    if (!validate(req, res)) return;

    const limit  = parseInt(req.query.limit)  || 10;
    const offset = parseInt(req.query.offset) || 0;
    const search = req.query.search           || null;
    const sort   = req.query.sort             || 'created_at';
    const order  = (req.query.order || 'desc').toUpperCase();

    try {
        let sql = `
            SELECT q.id, q.body, q.is_showcased, q.created_at, q.updated_at,
                   u.name AS author_name, u.username AS author_username,
                   COUNT(DISTINCT a.id) AS answer_count
            FROM questions q
            JOIN users u ON u.id = q.user_id
            LEFT JOIN answers a ON a.question_id = q.id
            WHERE 1=1
        `;
        const params = [];

        // Search on body OR author username
        if (search) {
            sql += ' AND (q.body LIKE ? OR u.username LIKE ? OR u.name LIKE ?)';
            params.push(`%${search}%`, `%${search}%`, `%${search}%`);
        }

        sql += ` GROUP BY q.id ORDER BY q.${sort} ${order} LIMIT ? OFFSET ?`;
        params.push(limit, offset);

        const [rows] = await pool.query(sql, params);

        let countSql = `
            SELECT COUNT(DISTINCT q.id) AS total FROM questions q
            JOIN users u ON u.id = q.user_id WHERE 1=1
        `;
        const countParams = [];
        if (search) {
            countSql += ' AND (q.body LIKE ? OR u.username LIKE ? OR u.name LIKE ?)';
            countParams.push(`%${search}%`, `%${search}%`, `%${search}%`);
        }
        const [[{ total }]] = await pool.query(countSql, countParams);

        res.json({ total, limit, offset, data: rows });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ─── GET /questions/:id ───────────────────────────────────────────────────────

router.get('/:id', [
    param('id').isInt({ min: 1 }).withMessage('id must be a positive integer'),
], async (req, res) => {
    if (!validate(req, res)) return;

    try {
        const [[question]] = await pool.query(`
            SELECT q.id, q.body, q.is_showcased, q.created_at, q.updated_at,
                   u.name AS author_name, u.username AS author_username
            FROM questions q
            JOIN users u ON u.id = q.user_id
            WHERE q.id = ?
        `, [req.params.id]);

        if (!question) return res.status(404).json({ error: 'Question not found.' });

        // Fetch answers separately
        const [answers] = await pool.query(`
            SELECT a.id, a.body, a.created_at, a.updated_at,
                   u.name AS author_name, u.username AS author_username
            FROM answers a
            JOIN users u ON u.id = a.user_id
            WHERE a.question_id = ?
            ORDER BY a.created_at ASC
        `, [req.params.id]);

        res.json({ ...question, answers });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ─── POST /questions ──────────────────────────────────────────────────────────

router.post('/', [
    body('user_id')
        .notEmpty().withMessage('user_id is required.')
        .isInt({ min: 1 }).withMessage('user_id must be a positive integer.'),
    body('body')
        .notEmpty().withMessage('body is required.')
        .isString().withMessage('body must be a string.')
        .isLength({ min: 10, max: 1000 }).withMessage('body must be between 10 and 1000 characters.')
        .matches(/[a-zA-Z]/).withMessage('body must contain at least some text.'),
], async (req, res) => {
    if (!validate(req, res)) return;

    const { user_id, body: questionBody } = req.body;

    try {
        const [[user]] = await pool.query('SELECT id FROM users WHERE id = ?', [user_id]);
        if (!user) return res.status(404).json({ error: 'User not found.' });

        const [result] = await pool.query(
            'INSERT INTO questions (user_id, body, is_showcased, created_at, updated_at) VALUES (?, ?, 0, NOW(), NOW())',
            [user_id, questionBody]
        );

        const [[newQuestion]] = await pool.query(`
            SELECT q.id, q.body, q.is_showcased, q.created_at, q.updated_at,
                   u.name AS author_name, u.username AS author_username
            FROM questions q JOIN users u ON u.id = q.user_id
            WHERE q.id = ?
        `, [result.insertId]);

        res.status(201).json(newQuestion);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ─── PUT /questions/:id ───────────────────────────────────────────────────────

router.put('/:id', [
    param('id').isInt({ min: 1 }).withMessage('id must be a positive integer.'),
    body('body')
        .notEmpty().withMessage('body is required.')
        .isString().withMessage('body must be a string.')
        .isLength({ min: 10, max: 1000 }).withMessage('body must be between 10 and 1000 characters.'),
    body('is_showcased')
        .optional()
        .isBoolean().withMessage('is_showcased must be true or false.'),
], async (req, res) => {
    if (!validate(req, res)) return;

    try {
        const [[question]] = await pool.query('SELECT id FROM questions WHERE id = ?', [req.params.id]);
        if (!question) return res.status(404).json({ error: 'Question not found.' });

        const isShowcased = req.body.is_showcased !== undefined ? req.body.is_showcased : undefined;

        let sql = 'UPDATE questions SET body = ?, updated_at = NOW()';
        const params = [req.body.body];

        if (isShowcased !== undefined) {
            sql += ', is_showcased = ?';
            params.push(isShowcased);
        }

        sql += ' WHERE id = ?';
        params.push(req.params.id);

        await pool.query(sql, params);

        const [[updated]] = await pool.query(`
            SELECT q.id, q.body, q.is_showcased, q.created_at, q.updated_at,
                   u.name AS author_name, u.username AS author_username
            FROM questions q JOIN users u ON u.id = q.user_id
            WHERE q.id = ?
        `, [req.params.id]);

        res.json(updated);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ─── DELETE /questions/:id ────────────────────────────────────────────────────

router.delete('/:id', [
    param('id').isInt({ min: 1 }).withMessage('id must be a positive integer.'),
], async (req, res) => {
    if (!validate(req, res)) return;

    try {
        const [[question]] = await pool.query('SELECT id FROM questions WHERE id = ?', [req.params.id]);
        if (!question) return res.status(404).json({ error: 'Question not found.' });

        await pool.query('DELETE FROM questions WHERE id = ?', [req.params.id]);
        res.status(200).json({ message: 'Question deleted successfully.' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
