/**
 * YouTube Channel Blocker - Storage Utilities
 * Helper functions for managing blocked channels in browser.storage.local
 */

const Storage = {
  /**
   * Get all blocked channels
   * @returns {Promise<string[]>} Array of channel IDs
   */
  async getBlockedChannels() {
    try {
      const result = await browser.storage.local.get('blockedChannels');
      return result.blockedChannels || [];
    } catch (error) {
      console.error('Error getting blocked channels:', error);
      return [];
    }
  },

  /**
   * Save blocked channels
   * @param {string[]} channels - Array of channel IDs
   * @returns {Promise<void>}
   */
  async saveBlockedChannels(channels) {
    try {
      await browser.storage.local.set({ blockedChannels: channels });
    } catch (error) {
      console.error('Error saving blocked channels:', error);
      throw error;
    }
  },

  /**
   * Add a channel to blocked list
   * @param {string} channelId - Channel ID to add
   * @returns {Promise<boolean>} True if added, false if already exists
   */
  async addBlockedChannel(channelId) {
    const channels = await this.getBlockedChannels();
    if (channels.includes(channelId)) {
      return false;
    }
    channels.push(channelId);
    await this.saveBlockedChannels(channels);
    return true;
  },

  /**
   * Remove a channel from blocked list
   * @param {string} channelId - Channel ID to remove
   * @returns {Promise<boolean>} True if removed, false if not found
   */
  async removeBlockedChannel(channelId) {
    const channels = await this.getBlockedChannels();
    const index = channels.indexOf(channelId);
    if (index > -1) {
      channels.splice(index, 1);
      await this.saveBlockedChannels(channels);
      return true;
    }
    return false;
  }
};

