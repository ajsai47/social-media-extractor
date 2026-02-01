/**
 * Authentication Utilities
 * Cookie file parsing for authenticated content access
 */

const fs = require('fs');
const path = require('path');

/**
 * Parse Netscape cookie file format
 * @param {string} filePath - Path to cookies.txt file
 * @returns {object[]} Array of cookie objects
 */
function parseNetscapeCookies(filePath) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Cookie file not found: ${filePath}`);
  }

  const content = fs.readFileSync(filePath, 'utf8');
  const cookies = [];

  for (const line of content.split('\n')) {
    // Skip comments and empty lines
    if (line.startsWith('#') || line.trim() === '') continue;

    const parts = line.split('\t');
    if (parts.length >= 7) {
      cookies.push({
        domain: parts[0],
        includeSubdomains: parts[1] === 'TRUE',
        path: parts[2],
        secure: parts[3] === 'TRUE',
        expires: parseInt(parts[4], 10),
        name: parts[5],
        value: parts[6]
      });
    }
  }

  return cookies;
}

/**
 * Parse JSON cookie file format (from browser extensions)
 * @param {string} filePath - Path to cookies.json file
 * @returns {object[]} Array of cookie objects
 */
function parseJsonCookies(filePath) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Cookie file not found: ${filePath}`);
  }

  const content = fs.readFileSync(filePath, 'utf8');
  return JSON.parse(content);
}

/**
 * Auto-detect and parse cookie file
 * @param {string} filePath - Path to cookie file
 * @returns {object[]} Array of cookie objects
 */
function parseCookies(filePath) {
  const ext = path.extname(filePath).toLowerCase();

  if (ext === '.json') {
    return parseJsonCookies(filePath);
  }

  return parseNetscapeCookies(filePath);
}

/**
 * Filter cookies for a specific domain
 * @param {object[]} cookies - Array of cookie objects
 * @param {string} domain - Domain to filter for
 * @returns {object[]} Filtered cookies
 */
function filterCookiesForDomain(cookies, domain) {
  return cookies.filter(cookie => {
    const cookieDomain = cookie.domain.startsWith('.')
      ? cookie.domain.slice(1)
      : cookie.domain;

    return domain.endsWith(cookieDomain) || domain === cookieDomain;
  });
}

/**
 * Convert cookies to yt-dlp format string
 * @param {string} filePath - Path to cookie file
 * @returns {string} yt-dlp cookie argument
 */
function toYtDlpArg(filePath) {
  // yt-dlp accepts Netscape format directly
  return `--cookies "${filePath}"`;
}

/**
 * Get cookies for a specific platform
 * @param {string} filePath - Path to cookie file
 * @param {string} platform - Platform name (tiktok, youtube, instagram)
 * @returns {object[]} Platform-specific cookies
 */
function getCookiesForPlatform(filePath, platform) {
  const cookies = parseCookies(filePath);

  const domains = {
    tiktok: ['tiktok.com', '.tiktok.com'],
    youtube: ['youtube.com', '.youtube.com', 'google.com', '.google.com'],
    instagram: ['instagram.com', '.instagram.com', 'facebook.com', '.facebook.com']
  };

  const platformDomains = domains[platform] || [];

  return cookies.filter(cookie => {
    const cookieDomain = cookie.domain.startsWith('.')
      ? cookie.domain.slice(1)
      : cookie.domain;

    return platformDomains.some(d => {
      const checkDomain = d.startsWith('.') ? d.slice(1) : d;
      return cookieDomain.endsWith(checkDomain) || cookieDomain === checkDomain;
    });
  });
}

module.exports = {
  parseNetscapeCookies,
  parseJsonCookies,
  parseCookies,
  filterCookiesForDomain,
  getCookiesForPlatform,
  toYtDlpArg
};
