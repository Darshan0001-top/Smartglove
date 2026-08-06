module.exports = (req, res) => {
  res.json({ status: 'ok', db: 'disconnected', timestamp: new Date().toISOString() });
};
