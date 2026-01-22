// Chat state
let conversationHistory = [];
let isLoading = false;
let messageCount = 1;

// DOM elements
const chatMessages = document.getElementById('chat-messages');
const messagesContainer = chatMessages.querySelector('.messages-container');
const userInput = document.getElementById('user-input');
const chatForm = document.getElementById('chat-form');
const sendBtn = document.getElementById('send-btn');
const suggestedActions = document.getElementById('suggested-actions');

// SVG Icons
const botAvatarSVG = `
  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"></path>
    <path d="M5 3v4"></path>
    <path d="M19 17v4"></path>
    <path d="M3 5h4"></path>
    <path d="M17 19h4"></path>
  </svg>
`;

const userAvatarSVG = `
  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"></path>
    <circle cx="12" cy="7" r="4"></circle>
  </svg>
`;

// Initialize
document.addEventListener('DOMContentLoaded', () => {
  // Set initial timestamp
  const initialTimestamp = document.getElementById('initial-timestamp');
  if (initialTimestamp) {
    initialTimestamp.textContent = formatTime(new Date());
  }

  userInput.focus();

  // Form submit
  chatForm.addEventListener('submit', (e) => {
    e.preventDefault();
    sendMessage();
  });

  // Suggested action clicks
  document.querySelectorAll('.action-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const action = btn.getAttribute('data-action');
      if (action) {
        userInput.value = action;
        sendMessage();
      }
    });
  });
});

function formatTime(date) {
  return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function formatMessage(text) {
  let formatted = escapeHtml(text);

  // Bold: **text** or __text__
  formatted = formatted.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  formatted = formatted.replace(/__(.*?)__/g, '<strong>$1</strong>');

  // Italic: *text* or _text_
  formatted = formatted.replace(/\*(.*?)\*/g, '<em>$1</em>');
  formatted = formatted.replace(/_(.*?)_/g, '<em>$1</em>');

  // Code blocks: ```code```
  formatted = formatted.replace(/```([\s\S]*?)```/g, '<pre><code>$1</code></pre>');

  // Inline code: `code`
  formatted = formatted.replace(/`([^`]+)`/g, '<code>$1</code>');

  // Headers
  formatted = formatted.replace(/^#### (.*?)$/gm, '<h4>$1</h4>');
  formatted = formatted.replace(/^### (.*?)$/gm, '<h3>$1</h3>');
  formatted = formatted.replace(/^## (.*?)$/gm, '<h2>$1</h2>');
  formatted = formatted.replace(/^# (.*?)$/gm, '<h1>$1</h1>');

  // Lists
  formatted = formatted.replace(/^[\-\*] (.*?)$/gm, '<li>$1</li>');
  formatted = formatted.replace(/(<li>.*?<\/li>\n?)+/g, '<ul>$&</ul>');

  // Tables
  formatted = formatTables(formatted);

  // Paragraphs
  formatted = formatted.replace(/\n\n/g, '</p><p>');
  formatted = formatted.replace(/\n/g, '<br>');

  if (!formatted.startsWith('<')) {
    formatted = '<p>' + formatted + '</p>';
  }

  // Color numbers
  formatted = formatted.replace(/\+[\d,.]+%/g, '<span class="positive">$&</span>');
  formatted = formatted.replace(/-[\d,.]+%/g, '<span class="negative">$&</span>');

  return formatted;
}

function formatTables(text) {
  const lines = text.split('\n');
  let inTable = false;
  let tableLines = [];
  let result = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const isTableLine = line.includes('|') && (line.startsWith('|') || line.endsWith('|'));

    if (isTableLine) {
      if (!inTable) {
        inTable = true;
        tableLines = [];
      }
      if (!line.match(/^\|[\s\-:|]+\|$/)) {
        tableLines.push(line);
      }
    } else {
      if (inTable) {
        result.push(buildTable(tableLines));
        inTable = false;
        tableLines = [];
      }
      result.push(line);
    }
  }

  if (inTable) {
    result.push(buildTable(tableLines));
  }

  return result.join('\n');
}

function buildTable(lines) {
  if (lines.length === 0) return '';

  let html = '<table>';

  lines.forEach((line, index) => {
    const cells = line.split('|').filter(cell => cell.trim() !== '');
    const tag = index === 0 ? 'th' : 'td';

    if (index === 0) html += '<thead>';
    if (index === 1) html += '<tbody>';

    html += '<tr>';
    cells.forEach(cell => {
      html += `<${tag}>${cell.trim()}</${tag}>`;
    });
    html += '</tr>';

    if (index === 0) html += '</thead>';
  });

  html += '</tbody></table>';
  return html;
}

function createMessageElement(role, content, timestamp) {
  const messageDiv = document.createElement('div');
  messageDiv.className = `message ${role}`;

  const avatarDiv = document.createElement('div');
  avatarDiv.className = `avatar ${role === 'bot' ? 'bot-avatar' : 'user-avatar'}`;
  avatarDiv.innerHTML = role === 'bot' ? botAvatarSVG : userAvatarSVG;

  const wrapperDiv = document.createElement('div');
  wrapperDiv.className = 'message-wrapper';

  const contentDiv = document.createElement('div');
  contentDiv.className = 'message-content';

  if (role === 'bot') {
    contentDiv.innerHTML = formatMessage(content);
  } else {
    contentDiv.innerHTML = `<p>${escapeHtml(content)}</p>`;
  }

  const timestampSpan = document.createElement('span');
  timestampSpan.className = 'timestamp';
  timestampSpan.textContent = timestamp;

  wrapperDiv.appendChild(contentDiv);
  wrapperDiv.appendChild(timestampSpan);

  if (role === 'bot') {
    messageDiv.appendChild(avatarDiv);
    messageDiv.appendChild(wrapperDiv);
  } else {
    messageDiv.appendChild(wrapperDiv);
    messageDiv.appendChild(avatarDiv);
  }

  return messageDiv;
}

function addMessage(role, content) {
  const timestamp = formatTime(new Date());
  const messageElement = createMessageElement(role, content, timestamp);
  messagesContainer.appendChild(messageElement);
  scrollToBottom();
}

function addTypingIndicator() {
  const typingDiv = document.createElement('div');
  typingDiv.className = 'typing-indicator';
  typingDiv.id = 'typing-indicator';

  typingDiv.innerHTML = `
    <div class="avatar bot-avatar">
      ${botAvatarSVG}
    </div>
    <div class="typing-dots">
      <span></span>
      <span></span>
      <span></span>
    </div>
  `;

  messagesContainer.appendChild(typingDiv);
  scrollToBottom();
}

function removeTypingIndicator() {
  const typingIndicator = document.getElementById('typing-indicator');
  if (typingIndicator) {
    typingIndicator.remove();
  }
}

function scrollToBottom() {
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function hideSuggestedActions() {
  if (suggestedActions) {
    suggestedActions.classList.add('hidden');
  }
}

async function sendMessage() {
  const message = userInput.value.trim();

  if (!message || isLoading) return;

  // Clear input
  userInput.value = '';

  // Hide suggested actions after first message
  hideSuggestedActions();

  // Add user message to UI
  addMessage('user', message);
  messageCount++;

  // Add to conversation history
  conversationHistory.push({
    role: 'user',
    content: message
  });

  // Disable input while loading
  isLoading = true;
  sendBtn.disabled = true;
  userInput.disabled = true;

  // Show typing indicator
  addTypingIndicator();

  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        messages: conversationHistory
      })
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to get response');
    }

    const data = await response.json();

    // Remove typing indicator
    removeTypingIndicator();

    // Add assistant response to UI
    addMessage('bot', data.response);

    // Add to conversation history
    conversationHistory.push({
      role: 'assistant',
      content: data.response
    });

  } catch (error) {
    console.error('Error:', error);
    removeTypingIndicator();
    addMessage('bot', `Sorry, I encountered an error: ${error.message}. Please try again.`);
  } finally {
    isLoading = false;
    sendBtn.disabled = false;
    userInput.disabled = false;
    userInput.focus();
  }
}
