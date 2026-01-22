const express = require('express');
const router = express.Router();

const DALOOPA_BASE_URL = 'https://app.daloopa.com/api/v2';

// Generate Basic Auth header for Daloopa
function getDaloopaAuthHeader() {
  const email = process.env.DALOOPA_EMAIL;
  const apiKey = process.env.DALOOPA_API_KEY;
  const credentials = Buffer.from(`${email}:${apiKey}`).toString('base64');
  return `Basic ${credentials}`;
}

// Helper function to make Daloopa API requests
async function daloopaRequest(endpoint, options = {}) {
  const url = `${DALOOPA_BASE_URL}${endpoint}`;
  const response = await fetch(url, {
    ...options,
    headers: {
      'Authorization': getDaloopaAuthHeader(),
      'Content-Type': 'application/json',
      ...options.headers
    }
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Daloopa API error: ${response.status} - ${error}`);
  }

  return response.json();
}

// GET /api/daloopa/companies - Search for companies
router.get('/companies', async (req, res, next) => {
  try {
    const { keyword } = req.query;
    const endpoint = keyword ? `/companies?keyword=${encodeURIComponent(keyword)}` : '/companies';
    const data = await daloopaRequest(endpoint);
    res.json(data);
  } catch (error) {
    next(error);
  }
});

// GET /api/daloopa/companies/:companyId/fundamentals - Get company fundamentals
router.get('/companies/:companyId/fundamentals', async (req, res, next) => {
  try {
    const { companyId } = req.params;
    const { periods } = req.query;

    let endpoint = `/companies/fundamentals?company_id=${companyId}`;
    if (periods) {
      endpoint += `&periods=${periods}`;
    }

    const data = await daloopaRequest(endpoint);
    res.json(data);
  } catch (error) {
    next(error);
  }
});

// GET /api/daloopa/companies/:companyId/series - Get financial series for a company
router.get('/companies/:companyId/series', async (req, res, next) => {
  try {
    const { companyId } = req.params;
    const { keywords } = req.query;

    let endpoint = `/companies/series?company_id=${companyId}`;
    if (keywords) {
      endpoint += `&keywords=${encodeURIComponent(keywords)}`;
    }

    const data = await daloopaRequest(endpoint);
    res.json(data);
  } catch (error) {
    next(error);
  }
});

// GET /api/daloopa/documents - Get company documents
router.get('/documents', async (req, res, next) => {
  try {
    const { company_id, filing_type, period } = req.query;

    let endpoint = '/documents?';
    const params = [];
    if (company_id) params.push(`company_id=${company_id}`);
    if (filing_type) params.push(`filing_type=${filing_type}`);
    if (period) params.push(`period=${period}`);

    endpoint += params.join('&');
    const data = await daloopaRequest(endpoint);
    res.json(data);
  } catch (error) {
    next(error);
  }
});

// GET /api/daloopa/download-model - Download company Excel model
router.get('/download-model', async (req, res, next) => {
  try {
    const { company_id, ticker, model_type = 'standard' } = req.query;

    let endpoint = `/download-company-model?model_type=${model_type}`;
    if (company_id) {
      endpoint += `&company_id=${company_id}`;
    } else if (ticker) {
      endpoint += `&ticker=${ticker}`;
    }

    const data = await daloopaRequest(endpoint);
    res.json(data);
  } catch (error) {
    next(error);
  }
});

// POST /api/daloopa/companies/status - Check model update status
router.post('/companies/status', async (req, res, next) => {
  try {
    const { companies } = req.body;
    const data = await daloopaRequest('/companies/status', {
      method: 'POST',
      body: JSON.stringify({ companies })
    });
    res.json(data);
  } catch (error) {
    next(error);
  }
});

module.exports = router;
