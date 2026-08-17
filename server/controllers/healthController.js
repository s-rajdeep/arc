exports.getHealth = (req, res) => {
  res.json({
    status: 'ok',
    message: 'Arc backend is running',
    timestamp: new Date().toISOString()
  });
};
