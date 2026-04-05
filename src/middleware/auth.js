const AUTH_KEY = process.env.API_AUTH_KEY || 'lattice-team-2026';

function authMiddleware(req, res, next) {
  const key = req.headers['x-api-key'] || req.query.key;
  
  if (!key || key !== AUTH_KEY) {
    return res.status(401).json({
      success: false,
      error: 'Unauthorized: Invalid or missing API key'
    });
  }
  
  next();
}

module.exports = authMiddleware;
