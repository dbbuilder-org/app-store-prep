/**
 * Text Generator
 *
 * Uses LiteLLM with OpenAI GPT-4o-mini to generate
 * App Store text content from project documentation.
 */

import OpenAI from 'openai';
import 'dotenv/config';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

/**
 * Generate all App Store text content
 * @param {ProjectInfo} projectInfo - Analyzed project information
 * @param {string} locale - Target locale (e.g., 'en-US')
 * @returns {Promise<AppStoreTextContent>}
 */
export async function generateAppStoreText(projectInfo, locale = 'en-US') {
  const context = buildContext(projectInfo);

  const [
    description,
    keywords,
    whatsNew,
    promotionalText,
    subtitle,
    privacyPolicy
  ] = await Promise.all([
    generateDescription(context, projectInfo),
    generateKeywords(context, projectInfo),
    generateWhatsNew(context, projectInfo),
    generatePromotionalText(context, projectInfo),
    generateSubtitle(context, projectInfo),
    generatePrivacyPolicySummary(context, projectInfo)
  ]);

  return {
    name: projectInfo.displayName || projectInfo.name,
    subtitle,
    description,
    keywords,
    whatsNew,
    promotionalText,
    privacyPolicy,
    locale,
    category: detectCategory(projectInfo),
    ageRating: '4+', // Default, should be reviewed
    generatedAt: new Date().toISOString()
  };
}

/**
 * Build context string from project documentation
 */
function buildContext(projectInfo) {
  const parts = [];

  parts.push(`App Name: ${projectInfo.displayName || projectInfo.name}`);
  parts.push(`Bundle ID: ${projectInfo.bundleId}`);
  parts.push(`Version: ${projectInfo.version}`);
  parts.push(`Type: ${projectInfo.type}`);

  if (projectInfo.description) {
    parts.push(`\nPackage Description: ${projectInfo.description}`);
  }

  if (projectInfo.features.length > 0) {
    parts.push(`\nDetected Features:`);
    for (const feature of projectInfo.features) {
      parts.push(`- ${feature.name}: ${feature.description}`);
    }
  }

  if (projectInfo.documentation.readme) {
    parts.push(`\n--- README ---\n${truncate(projectInfo.documentation.readme, 3000)}`);
  }

  if (projectInfo.documentation.claude) {
    parts.push(`\n--- Project Instructions (CLAUDE.md) ---\n${truncate(projectInfo.documentation.claude, 3000)}`);
  }

  if (projectInfo.documentation.requirements) {
    parts.push(`\n--- Requirements ---\n${truncate(projectInfo.documentation.requirements, 2000)}`);
  }

  if (projectInfo.documentation.roadmap) {
    parts.push(`\n--- Roadmap ---\n${truncate(projectInfo.documentation.roadmap, 1500)}`);
  }

  return parts.join('\n');
}

/**
 * Generate app description (up to 4000 characters)
 */
async function generateDescription(context, projectInfo) {
  const response = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      {
        role: 'system',
        content: `You are an expert App Store copywriter. Generate compelling app descriptions that convert browsers into users.

Rules:
- Maximum 4000 characters
- Start with a strong value proposition hook
- Use short paragraphs and bullet points for features
- Include emotional benefits, not just features
- End with a clear call to action
- Do NOT use markdown formatting (no **, ##, etc.)
- Use plain text with line breaks only
- Be professional but approachable`
      },
      {
        role: 'user',
        content: `Generate an App Store description for this app:\n\n${context}`
      }
    ],
    max_tokens: 1500,
    temperature: 0.7
  });

  return response.choices[0].message.content.trim();
}

/**
 * Generate keywords (up to 100 characters, comma-separated)
 */
async function generateKeywords(context, projectInfo) {
  const response = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      {
        role: 'system',
        content: `You are an ASO (App Store Optimization) expert. Generate optimal App Store keywords.

Rules:
- Maximum 100 characters total including commas
- Comma-separated, no spaces after commas
- Single words only (no phrases)
- No brand names or trademarked terms
- Focus on high-relevance, searchable terms
- Mix popular and niche keywords
- Do NOT include the app name itself`
      },
      {
        role: 'user',
        content: `Generate App Store keywords for this app:\n\n${context}`
      }
    ],
    max_tokens: 100,
    temperature: 0.5
  });

  // Ensure under 100 characters
  let keywords = response.choices[0].message.content.trim();
  while (keywords.length > 100) {
    const parts = keywords.split(',');
    parts.pop();
    keywords = parts.join(',');
  }

  return keywords;
}

/**
 * Generate What's New / Release Notes
 */
async function generateWhatsNew(context, projectInfo) {
  const response = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      {
        role: 'system',
        content: `You are a mobile app release manager. Generate concise, user-friendly release notes.

Rules:
- Maximum 4000 characters
- Use bullet points for clarity
- Focus on user benefits, not technical changes
- Group related changes
- Start with the most impactful updates
- Be specific but concise
- Use plain text, no markdown`
      },
      {
        role: 'user',
        content: `Generate release notes for version ${projectInfo.version} of this app:\n\n${context}`
      }
    ],
    max_tokens: 500,
    temperature: 0.6
  });

  return response.choices[0].message.content.trim();
}

/**
 * Generate promotional text (up to 170 characters)
 */
async function generatePromotionalText(context, projectInfo) {
  const response = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      {
        role: 'system',
        content: `You are a marketing copywriter. Generate a compelling promotional tagline.

Rules:
- Maximum 170 characters
- Single sentence or phrase
- Highlight the main value proposition
- Create urgency or excitement
- No quotes or markdown`
      },
      {
        role: 'user',
        content: `Generate a promotional tagline for this app:\n\n${context}`
      }
    ],
    max_tokens: 60,
    temperature: 0.8
  });

  let text = response.choices[0].message.content.trim();
  return text.slice(0, 170);
}

/**
 * Generate subtitle (up to 30 characters)
 */
async function generateSubtitle(context, projectInfo) {
  const response = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      {
        role: 'system',
        content: `You are an App Store optimization expert. Generate a short, punchy subtitle.

Rules:
- Maximum 30 characters
- Summarize the app's main purpose
- Use action words
- Be memorable and clear
- No punctuation at the end`
      },
      {
        role: 'user',
        content: `Generate an App Store subtitle for this app:\n\n${context}`
      }
    ],
    max_tokens: 20,
    temperature: 0.7
  });

  let subtitle = response.choices[0].message.content.trim();
  return subtitle.slice(0, 30);
}

/**
 * Generate privacy policy summary
 */
async function generatePrivacyPolicySummary(context, projectInfo) {
  const features = projectInfo.features.map(f => f.name).join(', ');

  const response = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      {
        role: 'system',
        content: `You are a privacy policy expert. Generate a clear, user-friendly privacy summary for App Store.

Rules:
- List data types collected
- Explain how data is used
- Note if data is shared with third parties
- Be transparent and compliant
- Use simple language`
      },
      {
        role: 'user',
        content: `Generate a privacy policy summary for an app with these features: ${features}\n\nApp context:\n${truncate(context, 2000)}`
      }
    ],
    max_tokens: 500,
    temperature: 0.4
  });

  return response.choices[0].message.content.trim();
}

/**
 * Detect app category based on features and description
 */
function detectCategory(projectInfo) {
  const keywords = [
    projectInfo.name.toLowerCase(),
    projectInfo.description.toLowerCase(),
    ...projectInfo.features.map(f => f.name.toLowerCase())
  ].join(' ');

  if (keywords.includes('inspection') || keywords.includes('compliance') ||
      keywords.includes('audit') || keywords.includes('safety')) {
    return 'Business';
  }
  if (keywords.includes('health') || keywords.includes('medical') ||
      keywords.includes('fitness')) {
    return 'Health & Fitness';
  }
  if (keywords.includes('finance') || keywords.includes('banking') ||
      keywords.includes('payment')) {
    return 'Finance';
  }
  if (keywords.includes('education') || keywords.includes('learning') ||
      keywords.includes('study')) {
    return 'Education';
  }
  if (keywords.includes('social') || keywords.includes('chat') ||
      keywords.includes('messaging')) {
    return 'Social Networking';
  }
  if (keywords.includes('photo') || keywords.includes('video') ||
      keywords.includes('camera')) {
    return 'Photo & Video';
  }
  if (keywords.includes('shop') || keywords.includes('store') ||
      keywords.includes('buy')) {
    return 'Shopping';
  }
  if (keywords.includes('travel') || keywords.includes('booking') ||
      keywords.includes('trip')) {
    return 'Travel';
  }
  if (keywords.includes('food') || keywords.includes('restaurant') ||
      keywords.includes('recipe')) {
    return 'Food & Drink';
  }

  return 'Utilities';
}

/**
 * Truncate text to max length
 */
function truncate(text, maxLength) {
  if (!text) return '';
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength) + '...';
}

/**
 * @typedef {Object} AppStoreTextContent
 * @property {string} name - App name
 * @property {string} subtitle - Short subtitle (30 chars)
 * @property {string} description - Full description (4000 chars)
 * @property {string} keywords - Comma-separated keywords (100 chars)
 * @property {string} whatsNew - Release notes
 * @property {string} promotionalText - Marketing tagline (170 chars)
 * @property {string} privacyPolicy - Privacy summary
 * @property {string} locale - Target locale
 * @property {string} category - App Store category
 * @property {string} ageRating - Age rating
 * @property {string} generatedAt - Generation timestamp
 */
