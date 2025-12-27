/**
 * Screenshot Generator
 *
 * Uses OpenAI DALL-E 3 to generate App Store screenshots
 * based on app features and branding.
 */

import OpenAI from 'openai';
import fs from 'fs/promises';
import path from 'path';
import 'dotenv/config';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// iPhone screenshot dimensions for App Store
const SCREENSHOT_SPECS = {
  'iphone-6.7': { width: 1290, height: 2796, name: 'iPhone 6.7"' },
  'iphone-6.5': { width: 1284, height: 2778, name: 'iPhone 6.5"' },
  'iphone-5.5': { width: 1242, height: 2208, name: 'iPhone 5.5"' },
  'ipad-12.9': { width: 2048, height: 2732, name: 'iPad 12.9"' }
};

/**
 * Generate App Store screenshots
 * @param {ProjectInfo} projectInfo - Analyzed project information
 * @param {AppStoreTextContent} textContent - Generated text content
 * @returns {Promise<Screenshot[]>}
 */
export async function generateScreenshots(projectInfo, textContent) {
  const screenshots = [];
  const screenshotScenes = buildScreenshotScenes(projectInfo, textContent);

  // Generate up to 5 screenshots (App Store allows up to 10)
  const scenesToGenerate = screenshotScenes.slice(0, 5);

  for (let i = 0; i < scenesToGenerate.length; i++) {
    const scene = scenesToGenerate[i];

    try {
      const screenshot = await generateScreenshot(
        scene,
        projectInfo,
        i + 1,
        scenesToGenerate.length
      );
      screenshots.push(screenshot);
    } catch (error) {
      console.error(`Failed to generate screenshot ${i + 1}: ${error.message}`);
      // Continue with other screenshots
    }
  }

  return screenshots;
}

/**
 * Build screenshot scene descriptions based on app features
 */
function buildScreenshotScenes(projectInfo, textContent) {
  const scenes = [];
  const appName = projectInfo.displayName || projectInfo.name;
  const brandColor = detectBrandColor(projectInfo);

  // Scene 1: Hero/Value proposition
  scenes.push({
    title: `Welcome to ${appName}`,
    subtitle: textContent.subtitle,
    type: 'hero',
    description: `A modern iPhone app screenshot showing a clean, professional welcome screen for ${appName}. The interface should have a ${brandColor} accent color, minimal design with the app name prominently displayed, and a clear call-to-action button. Professional app store quality mockup on a gradient background.`
  });

  // Scene 2-N: Feature-specific screens
  for (const feature of projectInfo.features.slice(0, 4)) {
    scenes.push(buildFeatureScene(feature, appName, brandColor));
  }

  // If we don't have enough features, add generic professional screens
  const genericScenes = [
    {
      title: 'Simple & Intuitive',
      subtitle: 'Easy to use interface',
      type: 'dashboard',
      description: `A modern iPhone app screenshot showing a clean dashboard interface for ${appName}. Professional cards showing key metrics and data. ${brandColor} accent colors on a light background. Clean typography, modern design, app store quality mockup.`
    },
    {
      title: 'Stay Organized',
      subtitle: 'Everything in one place',
      type: 'list',
      description: `A modern iPhone app screenshot showing an organized list view for ${appName}. Clean list items with icons, checkmarks, or status indicators. ${brandColor} accents, professional typography, app store quality mockup.`
    },
    {
      title: 'Take Action',
      subtitle: 'Complete tasks quickly',
      type: 'action',
      description: `A modern iPhone app screenshot showing a task or action screen for ${appName}. A form or action interface with input fields and a prominent action button. ${brandColor} button color, clean white background, app store quality mockup.`
    },
    {
      title: 'Track Progress',
      subtitle: 'Monitor your success',
      type: 'progress',
      description: `A modern iPhone app screenshot showing a progress tracking interface for ${appName}. Charts, progress bars, or completion indicators. ${brandColor} accent color, professional data visualization, app store quality mockup.`
    }
  ];

  while (scenes.length < 5) {
    const generic = genericScenes[scenes.length - projectInfo.features.length - 1];
    if (generic) {
      scenes.push(generic);
    } else {
      break;
    }
  }

  return scenes;
}

/**
 * Build a scene description for a specific feature
 */
function buildFeatureScene(feature, appName, brandColor) {
  const featureDescriptions = {
    'Camera': {
      title: 'Capture Everything',
      subtitle: 'Take photos instantly',
      description: `A modern iPhone app screenshot showing a camera capture interface for ${appName}. A viewfinder or photo preview with capture controls. Professional photography UI with ${brandColor} accents, app store quality mockup.`
    },
    'Location Services': {
      title: 'Find Your Way',
      subtitle: 'GPS-enabled tracking',
      description: `A modern iPhone app screenshot showing a map or location interface for ${appName}. A map view with location pins or route visualization. ${brandColor} accent pins, clean map style, app store quality mockup.`
    },
    'Push Notifications': {
      title: 'Stay Updated',
      subtitle: 'Real-time alerts',
      description: `A modern iPhone app screenshot showing a notifications or alerts interface for ${appName}. A list of notification cards with icons and timestamps. ${brandColor} accents, clean notification design, app store quality mockup.`
    },
    'Barcode Scanner': {
      title: 'Scan & Go',
      subtitle: 'Quick barcode scanning',
      description: `A modern iPhone app screenshot showing a barcode scanning interface for ${appName}. A camera viewfinder with scanning overlay and recognized code display. ${brandColor} scanning frame, app store quality mockup.`
    },
    'Biometric Authentication': {
      title: 'Secure Access',
      subtitle: 'Face ID enabled',
      description: `A modern iPhone app screenshot showing a secure login interface for ${appName}. A Face ID or fingerprint authentication screen with security indicators. ${brandColor} accents, professional security UI, app store quality mockup.`
    },
    'Offline Support': {
      title: 'Works Offline',
      subtitle: 'No internet needed',
      description: `A modern iPhone app screenshot showing offline capability for ${appName}. A content screen with a sync status indicator showing offline mode. ${brandColor} sync icon, clean interface, app store quality mockup.`
    },
    'Maps Integration': {
      title: 'Navigate Easily',
      subtitle: 'Interactive maps',
      description: `A modern iPhone app screenshot showing an interactive map for ${appName}. A full-screen map with location markers and a bottom sheet with details. ${brandColor} markers, modern map design, app store quality mockup.`
    }
  };

  const preset = featureDescriptions[feature.name];

  if (preset) {
    return {
      title: preset.title,
      subtitle: preset.subtitle,
      type: feature.icon || 'feature',
      description: preset.description
    };
  }

  // Generic feature scene
  return {
    title: feature.name,
    subtitle: feature.description,
    type: 'feature',
    description: `A modern iPhone app screenshot showing the ${feature.name} feature for ${appName}. ${feature.description}. ${brandColor} accent color, professional app interface, app store quality mockup.`
  };
}

/**
 * Generate a single screenshot using DALL-E 3
 */
async function generateScreenshot(scene, projectInfo, index, total) {
  const prompt = buildDallePrompt(scene, projectInfo, index);

  const response = await openai.images.generate({
    model: 'dall-e-3',
    prompt: prompt,
    n: 1,
    size: '1024x1792', // Portrait for phone screenshots
    quality: 'hd',
    style: 'vivid'
  });

  const imageUrl = response.data[0].url;
  const revisedPrompt = response.data[0].revised_prompt;

  // Download the image
  const imageResponse = await fetch(imageUrl);
  const imageBuffer = Buffer.from(await imageResponse.arrayBuffer());

  return {
    index,
    scene: scene.type,
    title: scene.title,
    subtitle: scene.subtitle,
    prompt: prompt,
    revisedPrompt: revisedPrompt,
    imageData: imageBuffer,
    filename: `screenshot_${index}_${scene.type}.png`
  };
}

/**
 * Build DALL-E prompt for screenshot generation
 */
function buildDallePrompt(scene, projectInfo, index) {
  const appName = projectInfo.displayName || projectInfo.name;
  const brandColor = detectBrandColor(projectInfo);

  return `Create a professional App Store screenshot for an iPhone app called "${appName}".

${scene.description}

Requirements:
- This is screenshot ${index} showing: ${scene.title} - ${scene.subtitle}
- Use a modern, clean iOS design language
- Include a realistic iPhone frame/bezel (iPhone 14 Pro style)
- Add a marketing headline at the top: "${scene.title}"
- Add a subtitle below: "${scene.subtitle}"
- Use ${brandColor} as the primary accent color
- Background should be a subtle gradient complementing the brand color
- UI elements should look realistic and functional
- High quality, photorealistic app store marketing asset
- Portrait orientation (phone-sized)
- No placeholder text like "Lorem ipsum"`;
}

/**
 * Detect brand color from project or use default
 */
function detectBrandColor(projectInfo) {
  // Try to detect from project name or type
  const name = (projectInfo.name || '').toLowerCase();

  if (name.includes('fire') || name.includes('red')) {
    return 'red (#DC2626)';
  }
  if (name.includes('green') || name.includes('eco') || name.includes('nature')) {
    return 'green (#10B981)';
  }
  if (name.includes('blue') || name.includes('ocean') || name.includes('water')) {
    return 'blue (#3B82F6)';
  }
  if (name.includes('purple') || name.includes('violet')) {
    return 'purple (#8B5CF6)';
  }
  if (name.includes('orange') || name.includes('sun')) {
    return 'orange (#F97316)';
  }

  // Default to a professional blue
  return 'blue (#3B82F6)';
}

/**
 * @typedef {Object} Screenshot
 * @property {number} index - Screenshot order
 * @property {string} scene - Scene type
 * @property {string} title - Marketing headline
 * @property {string} subtitle - Marketing subtitle
 * @property {string} prompt - DALL-E prompt used
 * @property {string} revisedPrompt - DALL-E revised prompt
 * @property {Buffer} imageData - PNG image data
 * @property {string} filename - Suggested filename
 */
