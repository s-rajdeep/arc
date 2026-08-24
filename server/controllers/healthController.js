const mongoose = require('mongoose');

exports.getHealth = (req, res) => {
  const dbStatus = mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
  res.json({
    status: 'ok',
    success: true,
    message: 'Arc backend is running',
    services: {
      database: dbStatus
    },
    timestamp: new Date().toISOString()
  });
};
