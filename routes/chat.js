const express = require('express');
const Anthropic = require('@anthropic-ai/sdk');
const router = express.Router();

const DALOOPA_BASE_URL = 'https://app.daloopa.com/api/v2';

// Initialize Anthropic client
const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY
});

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

// Define tools for Claude
const tools = [
  {
    name: 'search_companies',
    description: 'Search for companies by name or ticker symbol. Returns a list of matching companies with their IDs.',
    input_schema: {
      type: 'object',
      properties: {
        keyword: {
          type: 'string',
          description: 'Company name or ticker symbol to search for (e.g., "NVIDIA", "AAPL", "Microsoft")'
        }
      },
      required: ['keyword']
    }
  },
  {
    name: 'get_company_fundamentals',
    description: 'Get fundamental financial data for a company including revenue, earnings, margins, and other key metrics. Use this to analyze financial performance.',
    input_schema: {
      type: 'object',
      properties: {
        company_id: {
          type: 'string',
          description: 'The Daloopa company ID'
        },
        periods: {
          type: 'string',
          description: 'Comma-separated list of periods in format YYYYQ1-4 (e.g., "2024Q1,2024Q2,2024Q3")'
        }
      },
      required: ['company_id']
    }
  },
  {
    name: 'get_company_series',
    description: 'Get available financial data series for a company. Use this to discover what financial metrics are available.',
    input_schema: {
      type: 'object',
      properties: {
        company_id: {
          type: 'string',
          description: 'The Daloopa company ID'
        },
        keywords: {
          type: 'string',
          description: 'Optional keywords to filter series (e.g., "revenue", "margin", "EPS")'
        }
      },
      required: ['company_id']
    }
  },
  {
    name: 'get_company_documents',
    description: 'Get SEC filings and documents for a company (10-K, 10-Q, 8-K, earnings transcripts)',
    input_schema: {
      type: 'object',
      properties: {
        company_id: {
          type: 'string',
          description: 'The Daloopa company ID'
        },
        filing_type: {
          type: 'string',
          description: 'Type of filing (10-K, 10-Q, 8-K, Transcript)',
          enum: ['10-K', '10-Q', '8-K', 'Transcript']
        },
        period: {
          type: 'string',
          description: 'Period in format YYYYQ1-4'
        }
      },
      required: ['company_id']
    }
  }
];

// Execute tool calls
async function executeTool(name, input) {
  try {
    switch (name) {
      case 'search_companies': {
        const data = await daloopaRequest(`/companies?keyword=${encodeURIComponent(input.keyword)}`);
        return JSON.stringify(data, null, 2);
      }
      case 'get_company_fundamentals': {
        let endpoint = `/companies/fundamentals?company_id=${input.company_id}`;
        if (input.periods) {
          endpoint += `&periods=${input.periods}`;
        }
        const data = await daloopaRequest(endpoint);
        return JSON.stringify(data, null, 2);
      }
      case 'get_company_series': {
        let endpoint = `/companies/series?company_id=${input.company_id}`;
        if (input.keywords) {
          endpoint += `&keywords=${encodeURIComponent(input.keywords)}`;
        }
        const data = await daloopaRequest(endpoint);
        return JSON.stringify(data, null, 2);
      }
      case 'get_company_documents': {
        let endpoint = `/documents?company_id=${input.company_id}`;
        if (input.filing_type) {
          endpoint += `&filing_type=${input.filing_type}`;
        }
        if (input.period) {
          endpoint += `&period=${input.period}`;
        }
        const data = await daloopaRequest(endpoint);
        return JSON.stringify(data, null, 2);
      }
      default:
        return JSON.stringify({ error: 'Unknown tool' });
    }
  } catch (error) {
    return JSON.stringify({ error: error.message });
  }
}

// System prompt for the financial analyst
const SYSTEM_PROMPT = `You are an expert financial analyst assistant specializing in stock research and analysis. You have access to real-time financial data through the Daloopa API.

Your capabilities include:
- Searching for companies and retrieving their financial data
- Analyzing income statements, balance sheets, and cash flow statements
- Calculating and explaining financial ratios (P/E, P/B, ROE, margins, etc.)
- Providing insights on company performance and trends
- Comparing financial metrics across periods

When users ask about stocks or companies:
1. First search for the company to get its ID
2. Then retrieve relevant financial data
3. Provide clear, insightful analysis with specific numbers

Always cite specific data points and explain their significance. Use tables when presenting multiple metrics for clarity.

Be concise but thorough. If data is unavailable, explain what you tried and suggest alternatives.`;

// POST /api/chat - Handle chat messages
router.post('/', async (req, res, next) => {
  try {
    const { messages } = req.body;

    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ error: 'Messages array is required' });
    }

    // Keep track of all messages including tool calls
    let allMessages = [...messages];

    // Initial Claude API call
    console.log('Making initial Claude API call...');
    let response = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 4096,
      system: SYSTEM_PROMPT,
      tools: tools,
      messages: allMessages
    });

    // Handle tool use in a loop (max 10 iterations to prevent infinite loops)
    let iterations = 0;
    while (response.stop_reason === 'tool_use' && iterations < 10) {
      iterations++;
      console.log(`Tool use iteration ${iterations}, executing tools...`);

      const assistantMessage = {
        role: 'assistant',
        content: response.content
      };
      allMessages.push(assistantMessage);

      // Execute all tool calls
      const toolResults = [];
      for (const block of response.content) {
        if (block.type === 'tool_use') {
          console.log(`Executing tool: ${block.name}`, block.input);
          const result = await executeTool(block.name, block.input);
          console.log(`Tool ${block.name} result length: ${result.length}`);
          toolResults.push({
            type: 'tool_result',
            tool_use_id: block.id,
            content: result
          });
        }
      }

      // Add tool results to messages
      allMessages.push({ role: 'user', content: toolResults });

      // Continue conversation with tool results
      console.log('Continuing conversation with tool results...');
      response = await anthropic.messages.create({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 4096,
        system: SYSTEM_PROMPT,
        tools: tools,
        messages: allMessages
      });
    }

    console.log('Final response received, stop_reason:', response.stop_reason);

    // Extract text response
    const textContent = response.content
      .filter(block => block.type === 'text')
      .map(block => block.text)
      .join('\n');

    res.json({
      response: textContent,
      usage: response.usage
    });

  } catch (error) {
    console.error('Chat error:', error);
    next(error);
  }
});

module.exports = router;
