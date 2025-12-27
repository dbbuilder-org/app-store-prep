/**
 * App Icon Generator
 *
 * Uses OpenAI DALL-E 3 to generate app icons
 * and creates all required size variations.
 */

import OpenAI from 'openai';
import sharp from 'sharp';
import 'dotenv/config';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// Required iOS icon sizes
const IOS_ICON_SIZES = [
  { size: 1024, name: 'AppIcon-1024', purpose: 'App Store' },
  { size: 180, name: 'AppIcon-180', purpose: 'iPhone @3x' },
  { size: 167, name: 'AppIcon-167', purpose: 'iPad Pro @2x' },
  { size: 152, name: 'AppIcon-152', purpose: 'iPad @2x' },
  { size: 120, name: 'AppIcon-120', purpose: 'iPhone @2x' },
  { size: 87, name: 'AppIcon-87', purpose: 'Spotlight @3x' },
  { size: 80, name: 'AppIcon-80', purpose: 'Spotlight @2x' },
  { size: 76, name: 'AppIcon-76', purpose: 'iPad @1x' },
  { size: 60, name: 'AppIcon-60', purpose: 'iPhone @1x' },
  { size: 58, name: 'AppIcon-58', purpose: 'Settings @2x' },
  { size: 40, name: 'AppIcon-40', purpose: 'Spotlight @1x' },
  { size: 29, name: 'AppIcon-29', purpose: 'Settings @1x' },
  { size: 20, name: 'AppIcon-20', purpose: 'Notification @1x' }
];

/**
 * Generate app icon and all size variations
 * @param {ProjectInfo} projectInfo - Analyzed project information
 * @returns {Promise<AppIcon[]>}
 */
export async function generateAppIcon(projectInfo) {
  // Generate the base 1024x1024 icon
  const baseIcon = await generateBaseIcon(projectInfo);

  // Generate all size variations
  const icons = await generateIconSizes(baseIcon);

  return icons;
}

/**
 * Generate the base 1024x1024 app icon using DALL-E 3
 */
async function generateBaseIcon(projectInfo) {
  const prompt = buildIconPrompt(projectInfo);

  const response = await openai.images.generate({
    model: 'dall-e-3',
    prompt: prompt,
    n: 1,
    size: '1024x1024',
    quality: 'hd',
    style: 'vivid'
  });

  const imageUrl = response.data[0].url;
  const revisedPrompt = response.data[0].revised_prompt;

  // Download the image
  const imageResponse = await fetch(imageUrl);
  const imageBuffer = Buffer.from(await imageResponse.arrayBuffer());

  return {
    imageData: imageBuffer,
    prompt: prompt,
    revisedPrompt: revisedPrompt
  };
}

/**
 * Build DALL-E prompt for app icon
 */
function buildIconPrompt(projectInfo) {
  const appName = projectInfo.displayName || projectInfo.name;
  const brandColor = detectBrandColor(projectInfo);
  const iconStyle = detectIconStyle(projectInfo);
  const iconSymbol = detectIconSymbol(projectInfo);

  return `Create a professional iOS app icon for "${appName}".

Design Requirements:
- Single, centered ${iconSymbol}
- ${brandColor} as the primary color
- ${iconStyle} design style
- Clean, minimalist, and memorable
- No text or letters in the icon
- Gradient or solid background complementing the symbol
- Modern iOS app icon aesthetic
- Sharp, clean edges
- High contrast for visibility at small sizes
- Professional quality suitable for App Store
- Square format with no rounded corners (iOS adds these automatically)
- The symbol should be immediately recognizable and iconic`;
}

/**
 * Detect appropriate icon symbol based on app purpose
 */
function detectIconSymbol(projectInfo) {
  const keywords = [
    projectInfo.name.toLowerCase(),
    projectInfo.description?.toLowerCase() || '',
    ...projectInfo.features.map(f => f.name.toLowerCase())
  ].join(' ');

  if (keywords.includes('fire') || keywords.includes('safety') || keywords.includes('emergency')) {
    return 'flame or fire safety symbol';
  }
  if (keywords.includes('inspect') || keywords.includes('check') || keywords.includes('audit')) {
    return 'checkmark or clipboard with checkmark';
  }
  if (keywords.includes('photo') || keywords.includes('camera')) {
    return 'camera or lens symbol';
  }
  if (keywords.includes('location') || keywords.includes('map') || keywords.includes('navigate')) {
    return 'location pin or compass';
  }
  if (keywords.includes('finance') || keywords.includes('money') || keywords.includes('bank')) {
    return 'currency or wallet symbol';
  }
  if (keywords.includes('health') || keywords.includes('medical') || keywords.includes('fitness')) {
    return 'heart or health cross';
  }
  if (keywords.includes('message') || keywords.includes('chat') || keywords.includes('social')) {
    return 'speech bubble or message symbol';
  }
  if (keywords.includes('document') || keywords.includes('file') || keywords.includes('pdf')) {
    return 'document or file icon';
  }
  if (keywords.includes('calendar') || keywords.includes('schedule') || keywords.includes('event')) {
    return 'calendar or schedule symbol';
  }
  if (keywords.includes('task') || keywords.includes('todo') || keywords.includes('list')) {
    return 'checklist or task symbol';
  }
  if (keywords.includes('shop') || keywords.includes('store') || keywords.includes('cart')) {
    return 'shopping bag or cart';
  }
  if (keywords.includes('music') || keywords.includes('audio') || keywords.includes('sound')) {
    return 'music note or audio wave';
  }
  if (keywords.includes('video') || keywords.includes('play') || keywords.includes('stream')) {
    return 'play button or video camera';
  }
  if (keywords.includes('cloud') || keywords.includes('sync') || keywords.includes('backup')) {
    return 'cloud symbol';
  }
  if (keywords.includes('lock') || keywords.includes('secure') || keywords.includes('password')) {
    return 'lock or shield symbol';
  }

  // Default to a professional abstract symbol
  return 'abstract geometric shape representing efficiency and professionalism';
}

/**
 * Detect icon design style
 */
function detectIconStyle(projectInfo) {
  const type = projectInfo.type;

  if (type.includes('business') || type.includes('enterprise')) {
    return 'professional and corporate';
  }

  return 'modern, flat design with subtle gradients';
}

/**
 * Detect brand color from project
 */
function detectBrandColor(projectInfo) {
  const name = (projectInfo.name || '').toLowerCase();

  if (name.includes('fire') || name.includes('red')) {
    return 'red (#DC2626)';
  }
  if (name.includes('green') || name.includes('eco')) {
    return 'green (#10B981)';
  }
  if (name.includes('blue') || name.includes('ocean')) {
    return 'blue (#3B82F6)';
  }
  if (name.includes('purple')) {
    return 'purple (#8B5CF6)';
  }
  if (name.includes('orange')) {
    return 'orange (#F97316)';
  }

  return 'blue (#3B82F6)';
}

/**
 * Generate all icon size variations using sharp
 */
async function generateIconSizes(baseIcon) {
  const icons = [];

  for (const spec of IOS_ICON_SIZES) {
    const resizedBuffer = await sharp(baseIcon.imageData)
      .resize(spec.size, spec.size, {
        fit: 'cover',
        kernel: sharp.kernel.lanczos3
      })
      .png({ quality: 100 })
      .toBuffer();

    icons.push({
      size: spec.size,
      name: spec.name,
      purpose: spec.purpose,
      filename: `${spec.name}.png`,
      imageData: resizedBuffer
    });
  }

  // Also save the original prompt info with the base icon
  icons[0].prompt = baseIcon.prompt;
  icons[0].revisedPrompt = baseIcon.revisedPrompt;

  return icons;
}

/**
 * @typedef {Object} AppIcon
 * @property {number} size - Icon size in pixels
 * @property {string} name - Icon name
 * @property {string} purpose - Icon purpose (e.g., 'App Store')
 * @property {string} filename - Filename
 * @property {Buffer} imageData - PNG image data
 * @property {string} [prompt] - DALL-E prompt (only on base icon)
 * @property {string} [revisedPrompt] - DALL-E revised prompt
 */
