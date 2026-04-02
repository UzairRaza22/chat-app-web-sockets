// src/app.js
const express = require('express');

const app = express();
app.use(express.json());

// HTTP Auth Middleware (for REST routes)
const httpAuthMiddleware = (req, res, next) => {
    const token = req.headers.authorization;
    const userId = req.headers['user-id'];

    if (!token || !userId) {
        return res.status(401).json({ message: "Unauthorized" });
    }

    req.user = { id: userId.toString() };
    next();
};

// Test Route
app.get('/', (req, res) => res.send('✅ API Running'));

// Protected Route Example
app.get('/profile', httpAuthMiddleware, (req, res) => {
    res.json({ userId: req.user.id, message: "Your profile data" });
});

// Example POST
app.post('/echo', httpAuthMiddleware, (req, res) => {
    res.json({ userId: req.user.id, body: req.body });
});

module.exports = app;