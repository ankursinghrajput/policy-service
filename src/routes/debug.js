const express = require('express');

const router = express.Router();

// POST /debug/burn?ms=15000 - keeps a core busy so the CPU restart can be seen
// without a load tool. Only mounted when ENABLE_DEBUG_ROUTES=true.
router.post('/burn', (req, res) => {
  const ms = Math.min(Number(req.query.ms) || 15000, 60000);
  const until = Date.now() + ms;

  (function spin() {
    const slice = Date.now() + 50;
    while (Date.now() < slice);
    if (Date.now() < until) setImmediate(spin);
  })();

  res.status(202).json({ burningForMs: ms });
});

module.exports = router;
