/**
 * Caption/VTT Parser
 * Extracts plain text from VTT subtitle files
 */

/**
 * Parse VTT content into plain text
 * @param {string} vtt - VTT file content
 * @returns {string} Plain text transcript
 */
function parseVTT(vtt) {
  if (!vtt || typeof vtt !== 'string') {
    return '';
  }

  const lines = vtt.split('\n');
  const textLines = [];
  let lastLine = '';

  for (const line of lines) {
    // Skip VTT header
    if (line.startsWith('WEBVTT')) continue;

    // Skip timestamp lines (00:00:00.000 --> 00:00:05.000)
    if (line.includes('-->')) continue;

    // Skip empty lines
    if (line.trim() === '') continue;

    // Skip numeric cue identifiers
    if (/^\d+$/.test(line.trim())) continue;

    // Skip NOTE lines
    if (line.startsWith('NOTE')) continue;

    // Skip STYLE blocks
    if (line.startsWith('STYLE')) continue;

    // Clean the line
    let cleanLine = line.trim();

    // Remove VTT formatting tags like <c.colorWhite>text</c>
    cleanLine = cleanLine.replace(/<\/?[^>]+(>|$)/g, '');

    // Remove position/alignment cues
    cleanLine = cleanLine.replace(/\{[^}]+\}/g, '');

    // Skip if line is now empty
    if (cleanLine === '') continue;

    // Avoid duplicate consecutive lines (common in VTT)
    if (cleanLine !== lastLine.trim()) {
      textLines.push(cleanLine);
      lastLine = cleanLine;
    }
  }

  // Join and clean up whitespace
  return textLines.join(' ').replace(/\s+/g, ' ').trim();
}

/**
 * Parse SRT content into plain text
 * @param {string} srt - SRT file content
 * @returns {string} Plain text transcript
 */
function parseSRT(srt) {
  if (!srt || typeof srt !== 'string') {
    return '';
  }

  const lines = srt.split('\n');
  const textLines = [];
  let lastLine = '';

  for (const line of lines) {
    // Skip timestamp lines
    if (line.includes('-->')) continue;

    // Skip empty lines
    if (line.trim() === '') continue;

    // Skip numeric cue identifiers
    if (/^\d+$/.test(line.trim())) continue;

    const cleanLine = line.trim();

    // Avoid duplicates
    if (cleanLine !== lastLine.trim()) {
      textLines.push(cleanLine);
      lastLine = cleanLine;
    }
  }

  return textLines.join(' ').replace(/\s+/g, ' ').trim();
}

/**
 * Detect subtitle format and parse accordingly
 * @param {string} content - Subtitle file content
 * @returns {string} Plain text transcript
 */
function parse(content) {
  if (!content) return '';

  // Detect format based on content
  if (content.startsWith('WEBVTT')) {
    return parseVTT(content);
  }

  // SRT files typically start with a number
  if (/^\d+\s*\n/.test(content.trim())) {
    return parseSRT(content);
  }

  // Default to VTT parser
  return parseVTT(content);
}

module.exports = {
  parseVTT,
  parseSRT,
  parse
};
