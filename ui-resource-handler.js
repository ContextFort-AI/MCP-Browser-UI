/**
 * UI Resource Handler for MCP-UI integration.
 * Creates and manages UI resources that display live browser views.
 */

class UIResourceHandler {
  constructor() {
    // Map of tabId -> { debugUrl, currentUrl, title }
    this.resources = new Map();
  }

  /**
   * Register or update a UI resource for a tab.
   */
  register(tabId, debugUrl, currentUrl = '', title = '') {
    this.resources.set(tabId, {
      debugUrl,
      currentUrl,
      title,
      updatedAt: Date.now(),
    });
  }

  /**
   * Update the current URL/title for a tab's resource.
   */
  update(tabId, currentUrl, title = '') {
    const resource = this.resources.get(tabId);
    if (resource) {
      resource.currentUrl = currentUrl;
      resource.title = title;
      resource.updatedAt = Date.now();
    }
  }

  /**
   * Get the resource URI for a tab.
   */
  getResourceUri(tabId) {
    return `ui://browserbase/live-view/${tabId}`;
  }

  /**
   * Check if a resource exists for a tab.
   */
  has(tabId) {
    return this.resources.has(tabId);
  }

  /**
   * Remove a resource when tab is closed.
   */
  remove(tabId) {
    this.resources.delete(tabId);
  }

  /**
   * Generate the HTML content for the UI resource.
   * Includes iframe with live view + control bar.
   */
  generateHTML(tabId) {
    const resource = this.resources.get(tabId);
    if (!resource) {
      return this._generateErrorHTML('Session not found');
    }

    const { debugUrl, currentUrl, title } = resource;

    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Browserbase Live View</title>
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }

    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: #1a1a1a;
      color: #fff;
      height: 100vh;
      display: flex;
      flex-direction: column;
    }

    .control-bar {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 12px;
      background: #2d2d2d;
      border-bottom: 1px solid #404040;
      min-height: 44px;
    }

    .control-btn {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 32px;
      height: 32px;
      border: none;
      border-radius: 6px;
      background: #404040;
      color: #fff;
      cursor: pointer;
      transition: background 0.15s;
    }

    .control-btn:hover {
      background: #505050;
    }

    .control-btn:active {
      background: #606060;
    }

    .control-btn svg {
      width: 16px;
      height: 16px;
    }

    .url-bar {
      flex: 1;
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 6px 12px;
      background: #1a1a1a;
      border-radius: 6px;
      border: 1px solid #404040;
      min-width: 0;
    }

    .url-bar .lock-icon {
      color: #4ade80;
      flex-shrink: 0;
    }

    .url-bar .lock-icon svg {
      width: 14px;
      height: 14px;
    }

    .url-text {
      flex: 1;
      font-size: 13px;
      color: #a0a0a0;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .url-text .domain {
      color: #fff;
    }

    .status-indicator {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 4px 10px;
      background: #065f46;
      border-radius: 12px;
      font-size: 12px;
      color: #4ade80;
    }

    .status-dot {
      width: 6px;
      height: 6px;
      background: #4ade80;
      border-radius: 50%;
      animation: pulse 2s infinite;
    }

    @keyframes pulse {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.5; }
    }

    .browser-frame {
      flex: 1;
      border: none;
      background: #000;
    }

    .error-container {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-direction: column;
      gap: 16px;
      color: #a0a0a0;
    }

    .error-container svg {
      width: 48px;
      height: 48px;
      color: #ef4444;
    }
  </style>
</head>
<body>
  <div class="control-bar">
    <button class="control-btn" onclick="refresh()" title="Refresh">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M23 4v6h-6M1 20v-6h6"/>
        <path d="M3.51 9a9 9 0 0114.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0020.49 15"/>
      </svg>
    </button>

    <div class="url-bar">
      <span class="lock-icon">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
          <path d="M7 11V7a5 5 0 0110 0v4"/>
        </svg>
      </span>
      <span class="url-text" id="url-display">${this._formatUrl(currentUrl)}</span>
    </div>

    <div class="status-indicator">
      <span class="status-dot"></span>
      <span>Live</span>
    </div>

    <button class="control-btn" onclick="openExternal()" title="Open in Browser">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6"/>
        <polyline points="15 3 21 3 21 9"/>
        <line x1="10" y1="14" x2="21" y2="3"/>
      </svg>
    </button>
  </div>

  <iframe
    id="browser-frame"
    class="browser-frame"
    src="${this._escapeHtml(debugUrl)}"
    allow="clipboard-read; clipboard-write"
  ></iframe>

  <script>
    const debugUrl = ${JSON.stringify(debugUrl)};
    const currentUrl = ${JSON.stringify(currentUrl)};

    function refresh() {
      const frame = document.getElementById('browser-frame');
      frame.src = frame.src;
    }

    function openExternal() {
      window.open(debugUrl, '_blank');
    }

    // Listen for messages from parent (host) if needed
    window.addEventListener('message', (event) => {
      if (event.data.type === 'urlUpdate') {
        document.getElementById('url-display').innerHTML = formatUrl(event.data.url);
      }
    });

    function formatUrl(url) {
      try {
        const parsed = new URL(url);
        return '<span class="domain">' + parsed.hostname + '</span>' + parsed.pathname + parsed.search;
      } catch {
        return url || 'about:blank';
      }
    }
  </script>
</body>
</html>`;
  }

  /**
   * Format URL for display, highlighting the domain.
   */
  _formatUrl(url) {
    if (!url || url === 'about:blank') {
      return 'about:blank';
    }
    try {
      const parsed = new URL(url);
      return `<span class="domain">${this._escapeHtml(parsed.hostname)}</span>${this._escapeHtml(parsed.pathname)}${this._escapeHtml(parsed.search)}`;
    } catch {
      return this._escapeHtml(url);
    }
  }

  /**
   * Escape HTML special characters.
   */
  _escapeHtml(str) {
    if (!str) return '';
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  /**
   * Generate error HTML.
   */
  _generateErrorHTML(message) {
    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Error</title>
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: #1a1a1a;
      color: #fff;
      height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-direction: column;
      gap: 16px;
    }
    .error-icon { color: #ef4444; }
    .error-message { color: #a0a0a0; }
  </style>
</head>
<body>
  <svg class="error-icon" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
    <circle cx="12" cy="12" r="10"/>
    <line x1="12" y1="8" x2="12" y2="12"/>
    <line x1="12" y1="16" x2="12.01" y2="16"/>
  </svg>
  <p class="error-message">${this._escapeHtml(message)}</p>
</body>
</html>`;
  }

  /**
   * Get the UIResource object for MCP-UI response.
   * This is what gets added to _meta.ui in tool responses.
   */
  getUIResourceMeta(tabId) {
    if (!this.has(tabId)) {
      return null;
    }
    return {
      resourceUri: this.getResourceUri(tabId),
    };
  }

  /**
   * Build the full UIResource payload for when host fetches the resource.
   */
  getUIResourcePayload(tabId) {
    const html = this.generateHTML(tabId);
    return {
      uri: this.getResourceUri(tabId),
      mimeType: 'text/html',
      text: html,
    };
  }
}

// Singleton instance
let _handler = null;

export function getUIResourceHandler() {
  if (!_handler) {
    _handler = new UIResourceHandler();
  }
  return _handler;
}

export { UIResourceHandler };
