/**
 * YouTube Channel Blocker - Popup Script
 * Handles UI for adding/removing blocked channels
 */

(function() {
  'use strict';

  const channelInput = document.getElementById('channelInput');
  const addButton = document.getElementById('addButton');
  const blockedList = document.getElementById('blockedList');
  const countSpan = document.getElementById('count');
  const messageDiv = document.getElementById('message');

  /**
   * Extract and normalize channel ID from URL
   * @param {string} url - Channel URL
   * @returns {string|null} - Normalized channel ID or null
   */
  function normalizeChannelId(url) {
    if (!url) return null;

    url = url.trim();

    // Handle @channelname format
    const handleMatch = url.match(/@([a-zA-Z0-9_-]+)/);
    if (handleMatch) {
      return '@' + handleMatch[1];
    }

    // Handle /channel/UCxxxx format
    const channelMatch = url.match(/\/channel\/(UC[a-zA-Z0-9_-]+)/);
    if (channelMatch) {
      return channelMatch[1];
    }

    // Handle /c/channelname format
    const cMatch = url.match(/\/c\/([a-zA-Z0-9_-]+)/);
    if (cMatch) {
      return 'c/' + cMatch[1];
    }

    // Handle /user/username format
    const userMatch = url.match(/\/user\/([a-zA-Z0-9_-]+)/);
    if (userMatch) {
      return 'user/' + userMatch[1];
    }

    // If just a handle without @, add @
    if (/^[a-zA-Z0-9_-]+$/.test(url)) {
      return '@' + url;
    }

    return null;
  }

  /**
   * Format channel ID for display
   * @param {string} channelId - Channel ID
   * @returns {string} - Formatted display name
   */
  function formatChannelDisplay(channelId) {
    if (channelId.startsWith('@')) {
      return channelId;
    }
    if (channelId.startsWith('c/')) {
      return channelId;
    }
    if (channelId.startsWith('user/')) {
      return channelId;
    }
    // Channel ID (UC...)
    return channelId.substring(0, 12) + '...';
  }

  /**
   * Show message to user
   * @param {string} text - Message text
   * @param {string} type - Message type: 'success' or 'error'
   */
  function showMessage(text, type = 'success') {
    messageDiv.textContent = text;
    messageDiv.className = `message ${type}`;
    messageDiv.style.display = 'block';

    setTimeout(() => {
      messageDiv.style.display = 'none';
    }, 3000);
  }

  /**
   * Load and display blocked channels
   */
  async function loadBlockedChannels() {
    try {
      const result = await browser.storage.local.get('blockedChannels');
      const channels = result.blockedChannels || [];
      
      countSpan.textContent = channels.length;

      if (channels.length === 0) {
        blockedList.innerHTML = '<p class="empty-message">No channels blocked yet</p>';
        return;
      }

      // Use document.createElement for safer DOM manipulation
      blockedList.innerHTML = '';
      channels.forEach(channelId => {
        const item = document.createElement('div');
        item.className = 'blocked-item';
        
        const name = document.createElement('span');
        name.className = 'channel-name';
        name.textContent = formatChannelDisplay(channelId);
        
        const button = document.createElement('button');
        button.className = 'remove-button';
        button.textContent = 'Unblock';
        button.setAttribute('data-channel', channelId);
        button.addEventListener('click', async () => {
          await removeChannel(channelId);
        });
        
        item.appendChild(name);
        item.appendChild(button);
        blockedList.appendChild(item);
      });
    } catch (error) {
      console.error('Error loading blocked channels:', error);
      showMessage('Error loading blocked channels', 'error');
    }
  }

  /**
   * Add a channel to the blocked list
   */
  async function addChannel() {
    const input = channelInput.value.trim();
    if (!input) {
      showMessage('Please enter a channel URL', 'error');
      return;
    }

    const channelId = normalizeChannelId(input);
    if (!channelId) {
      showMessage('Invalid channel URL format', 'error');
      return;
    }

    try {
      const result = await browser.storage.local.get('blockedChannels');
      const channels = result.blockedChannels || [];

      if (channels.includes(channelId)) {
        showMessage('Channel is already blocked', 'error');
        return;
      }

      channels.push(channelId);
      await browser.storage.local.set({ blockedChannels: channels });

      channelInput.value = '';
      showMessage('Channel blocked successfully', 'success');
      loadBlockedChannels();
    } catch (error) {
      console.error('Error adding channel:', error);
      showMessage('Error blocking channel', 'error');
    }
  }

  /**
   * Remove a channel from the blocked list
   * @param {string} channelId - Channel ID to remove
   */
  async function removeChannel(channelId) {
    try {
      const result = await browser.storage.local.get('blockedChannels');
      const channels = result.blockedChannels || [];
      
      const index = channels.indexOf(channelId);
      if (index > -1) {
        channels.splice(index, 1);
        await browser.storage.local.set({ blockedChannels: channels });
        showMessage('Channel unblocked', 'success');
        loadBlockedChannels();
      }
    } catch (error) {
      console.error('Error removing channel:', error);
      showMessage('Error unblocking channel', 'error');
    }
  }

  // Event listeners
  addButton.addEventListener('click', addChannel);
  channelInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      addChannel();
    }
  });

  // Initialize
  loadBlockedChannels();
})();

