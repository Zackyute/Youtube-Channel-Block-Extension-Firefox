/**
 * YouTube Channel Blocker - Content Script
 * Filters out videos from blocked channels on YouTube pages
 */

(function() {
  'use strict';

  // Cache for blocked channels to avoid repeated storage reads
  let blockedChannels = new Set();
  let isProcessing = false;

  /**
   * Load blocked channels from storage
   */
  async function loadBlockedChannels() {
    try {
      const result = await browser.storage.local.get('blockedChannels');
      const channels = result.blockedChannels || [];
      blockedChannels = new Set(channels);
      return blockedChannels;
    } catch (error) {
      console.error('Error loading blocked channels:', error);
      return new Set();
    }
  }

  /**
   * Extract channel ID from various YouTube URL formats
   * @param {string} url - Channel URL or path
   * @returns {string|null} - Normalized channel identifier or null
   */
  function normalizeChannelId(url) {
    if (!url) return null;

    // Remove leading/trailing whitespace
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

    return null;
  }

  /**
   * Extract channel ID from a video element
   * @param {Element} videoElement - Video container element
   * @returns {string|null} - Channel ID or null
   */
  function extractChannelIdFromVideo(videoElement) {
    // Try multiple selectors to find channel link/identifier
    
    // Method 1: Look for channel link in metadata
    const channelLink = videoElement.querySelector('a[href*="/channel/"], a[href*="/@"], a[href*="/c/"], a[href*="/user/"]');
    if (channelLink) {
      const href = channelLink.getAttribute('href');
      if (href) {
        const channelId = normalizeChannelId(href);
        if (channelId) return channelId;
      }
    }

    // Method 2: Look for channel name in aria-label or text
    const metadataElement = videoElement.querySelector('#metadata, #channel-name, .ytd-channel-name');
    if (metadataElement) {
      const channelAnchor = metadataElement.querySelector('a');
      if (channelAnchor) {
        const href = channelAnchor.getAttribute('href');
        if (href) {
          const channelId = normalizeChannelId(href);
          if (channelId) return channelId;
        }
      }
    }

    // Method 3: Try to find in video owner/renderer
    const ownerElement = videoElement.querySelector('ytd-channel-name a, ytd-video-owner-renderer a, #channel-name a');
    if (ownerElement) {
      const href = ownerElement.getAttribute('href');
      if (href) {
        const channelId = normalizeChannelId(href);
        if (channelId) return channelId;
      }
    }

    // Method 4: Check for channel ID in data attributes or custom attributes
    const channelIdAttr = videoElement.getAttribute('data-channel-id') || 
                         videoElement.querySelector('[data-channel-id]')?.getAttribute('data-channel-id');
    if (channelIdAttr) {
      return normalizeChannelId(channelIdAttr);
    }

    return null;
  }

  /**
   * Check if a video element belongs to a blocked channel
   * @param {Element} videoElement - Video container element
   * @returns {boolean} - True if blocked
   */
  function isBlocked(videoElement) {
    const channelId = extractChannelIdFromVideo(videoElement);
    if (!channelId) return false;
    return blockedChannels.has(channelId);
  }

  /**
   * Hide a video element by setting display: none
   * @param {Element} element - Element to hide
   */
  function hideVideo(element) {
    // Hide the parent container that wraps the video card
    // This could be ytd-rich-item-renderer, ytd-video-renderer, ytd-compact-video-renderer, etc.
    let container = element;
    
    // Find the top-level video renderer container
    while (container && container.parentElement) {
      const tagName = container.tagName?.toLowerCase();
      if (tagName && (
        tagName.includes('ytd-rich-item-renderer') ||
        tagName.includes('ytd-video-renderer') ||
        tagName.includes('ytd-compact-video-renderer') ||
        tagName.includes('ytd-grid-video-renderer') ||
        tagName.includes('ytd-playlist-video-renderer')
      )) {
        container.style.display = 'none';
        container.setAttribute('data-youtube-blocker-hidden', 'true');
        return;
      }
      container = container.parentElement;
    }

    // Fallback: hide the element itself
    element.style.display = 'none';
    element.setAttribute('data-youtube-blocker-hidden', 'true');
  }

  /**
   * Process all videos on the page and hide blocked ones
   */
  function filterVideos() {
    if (isProcessing) return;
    isProcessing = true;

    // Select all video containers (various YouTube renderer types)
    const videoSelectors = [
      'ytd-rich-item-renderer',
      'ytd-video-renderer',
      'ytd-compact-video-renderer',
      'ytd-grid-video-renderer',
      'ytd-playlist-video-renderer'
    ];

    let processedCount = 0;
    videoSelectors.forEach(selector => {
      const videos = document.querySelectorAll(`${selector}:not([data-youtube-blocker-hidden])`);
      videos.forEach(video => {
        if (isBlocked(video)) {
          hideVideo(video);
          processedCount++;
        }
      });
    });

    isProcessing = false;
  }

  /**
   * Initialize the blocker
   */
  async function init() {
    // Load blocked channels
    await loadBlockedChannels();
    
    // Filter existing videos
    filterVideos();

    // Watch for storage changes (when user adds/removes channels)
    browser.storage.onChanged.addListener((changes, areaName) => {
      if (areaName === 'local' && changes.blockedChannels) {
        blockedChannels = new Set(changes.blockedChannels.newValue || []);
        filterVideos();
      }
    });

    // Watch for dynamically loaded content (infinite scroll, recommendations)
    const observer = new MutationObserver((mutations) => {
      let shouldFilter = false;
      
      mutations.forEach((mutation) => {
        mutation.addedNodes.forEach((node) => {
          if (node.nodeType === Node.ELEMENT_NODE) {
            const tagName = node.tagName?.toLowerCase();
            // Check if a video container was added
            if (tagName && (
              tagName.includes('ytd-rich-item-renderer') ||
              tagName.includes('ytd-video-renderer') ||
              tagName.includes('ytd-compact-video-renderer') ||
              tagName.includes('ytd-grid-video-renderer') ||
              tagName.includes('ytd-playlist-video-renderer') ||
              node.querySelector && node.querySelector('ytd-rich-item-renderer, ytd-video-renderer, ytd-compact-video-renderer')
            )) {
              shouldFilter = true;
            }
          }
        });
      });

      if (shouldFilter) {
        // Debounce filtering to avoid excessive processing
        setTimeout(filterVideos, 100);
      }
    });

    // Start observing
    observer.observe(document.body, {
      childList: true,
      subtree: true
    });

    // Also filter on page navigation (YouTube SPA)
    let lastUrl = location.href;
    new MutationObserver(() => {
      const url = location.href;
      if (url !== lastUrl) {
        lastUrl = url;
        setTimeout(() => {
          filterVideos();
        }, 1000);
      }
    }).observe(document, { subtree: true, childList: true });
  }

  // Start when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

