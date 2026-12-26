const accounts = require('../services/accounts');
const jwt = require('jsonwebtoken');
const pool = require('../config/mysql');

function deny(req, res) {
    return res.status(403).json({ success: false, message: 'Accès interdit' });
}

async function identify(req, res, next) {
    const bearer = /^Bearer (\S+)$/i.exec(req.get('Authorization') || '');
    const unauthorized = () => res.status(401).json({ success: false, message: 'Authentification requise' });
    if (!bearer) return unauthorized();

    let claims;
    try {
        claims = jwt.verify(bearer[1], process.env.JWT_SECRET, { algorithms: ['HS256'] });
    } catch {
        return unauthorized();
    }
    if (!Number.isInteger(claims.exp) || typeof claims.sub !== 'string' ||
        !/^[1-9]\d{0,18}$/.test(claims.sub) || BigInt(claims.sub) > 9223372036854775807n) {
        return unauthorized();
    }
    if (!accounts.has(claims.role)) return deny(req, res);
    const { fields, table } = accounts.get(claims.role);
    const [[student]] = await pool.execute(
        `SELECT ${fields}, created_at FROM ${table} WHERE id = CAST(? AS SIGNED)`,
        [claims.sub]
    );
    if (!student || String(student.id) !== claims.sub) return unauthorized();
    req.role = claims.role;
    req.account = student;
    if (req.role === 'student') req.student = student;
    next();
}

function authenticate(req, res, next) {
    return identify(req, res, () => req.role === 'student' ? next() : deny(req, res));
}

// Fenêtres fixes par adresse IP pour une instance Express.
const attempts = new Map();
const windowMs = 15 * 60 * 1000;
setInterval(() => {
    for (const [ip, entry] of attempts) {
        if (entry.until <= Date.now()) attempts.delete(ip);
    }
}, windowMs).unref();

function limitLogin(req, res, next) {
    let entry = attempts.get(req.ip);
    if (!entry || entry.until <= Date.now()) {
        entry = { count: 0, until: Date.now() + windowMs };
        attempts.set(req.ip, entry);
    }
    if (++entry.count > 10) {
        res.set('Retry-After', String(Math.ceil((entry.until - Date.now()) / 1000)));
        return res.status(429).json({ success: false, message: 'Trop de tentatives' });
    }
    next();
}

module.exports = { identify, authenticate, deny, limitLogin };
