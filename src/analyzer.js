/**
 * Project Analyzer
 *
 * Detects project type (Vue/Capacitor or React Native) and extracts
 * relevant information for App Store asset generation.
 */

import fs from 'fs/promises';
import path from 'path';
import { glob } from 'glob';

/**
 * Analyze a mobile app project
 * @param {string} projectPath - Path to project root
 * @returns {Promise<ProjectInfo>}
 */
export async function analyzeProject(projectPath) {
  const projectType = await detectProjectType(projectPath);
  const packageJson = await readPackageJson(projectPath);
  const documentation = await gatherDocumentation(projectPath);
  const features = await detectFeatures(projectPath, projectType);
  const appConfig = await getAppConfig(projectPath, projectType);

  return {
    type: projectType,
    path: projectPath,
    name: appConfig.name || packageJson.name || 'Unknown App',
    displayName: appConfig.displayName || appConfig.name || packageJson.name,
    bundleId: appConfig.bundleId || 'com.example.app',
    version: appConfig.version || packageJson.version || '1.0.0',
    description: packageJson.description || '',
    documentation,
    features,
    dependencies: packageJson.dependencies || {},
    devDependencies: packageJson.devDependencies || {},
    appConfig
  };
}

/**
 * Detect if project is Vue/Capacitor or React Native
 */
async function detectProjectType(projectPath) {
  const packageJson = await readPackageJson(projectPath);
  const deps = {
    ...packageJson.dependencies,
    ...packageJson.devDependencies
  };

  // Check for Capacitor (Vue/Angular/React with Capacitor)
  if (deps['@capacitor/core'] || deps['@capacitor/cli']) {
    if (deps['vue'] || deps['@vue/cli-service']) {
      return 'vue-capacitor';
    }
    if (deps['react']) {
      return 'react-capacitor';
    }
    return 'capacitor';
  }

  // Check for React Native
  if (deps['react-native'] || deps['expo']) {
    if (deps['expo']) {
      return 'expo';
    }
    return 'react-native';
  }

  // Check for iOS/Android folders
  const hasIos = await pathExists(path.join(projectPath, 'ios'));
  const hasAndroid = await pathExists(path.join(projectPath, 'android'));

  if (hasIos || hasAndroid) {
    // Check for capacitor.config
    if (await pathExists(path.join(projectPath, 'capacitor.config.ts')) ||
        await pathExists(path.join(projectPath, 'capacitor.config.json'))) {
      return 'capacitor';
    }
    return 'react-native';
  }

  return 'unknown';
}

/**
 * Read package.json from project
 */
async function readPackageJson(projectPath) {
  try {
    const content = await fs.readFile(path.join(projectPath, 'package.json'), 'utf-8');
    return JSON.parse(content);
  } catch {
    return {};
  }
}

/**
 * Gather documentation from project
 */
async function gatherDocumentation(projectPath) {
  const docs = {
    readme: '',
    claude: '',
    requirements: '',
    roadmap: '',
    changelog: '',
    other: []
  };

  // Read README
  for (const name of ['README.md', 'readme.md', 'Readme.md']) {
    try {
      docs.readme = await fs.readFile(path.join(projectPath, name), 'utf-8');
      break;
    } catch {}
  }

  // Read CLAUDE.md (project instructions)
  try {
    docs.claude = await fs.readFile(path.join(projectPath, 'CLAUDE.md'), 'utf-8');
  } catch {}

  // Read REQUIREMENTS.md
  for (const name of ['REQUIREMENTS.md', 'requirements.md', 'docs/REQUIREMENTS.md']) {
    try {
      docs.requirements = await fs.readFile(path.join(projectPath, name), 'utf-8');
      break;
    } catch {}
  }

  // Read ROADMAP.md
  for (const name of ['ROADMAP.md', 'roadmap.md', 'docs/ROADMAP.md']) {
    try {
      docs.roadmap = await fs.readFile(path.join(projectPath, name), 'utf-8');
      break;
    } catch {}
  }

  // Read CHANGELOG
  for (const name of ['CHANGELOG.md', 'changelog.md', 'HISTORY.md']) {
    try {
      docs.changelog = await fs.readFile(path.join(projectPath, name), 'utf-8');
      break;
    } catch {}
  }

  // Find other markdown docs
  try {
    const mdFiles = await glob('docs/**/*.md', { cwd: projectPath });
    for (const file of mdFiles.slice(0, 10)) { // Limit to 10 docs
      try {
        const content = await fs.readFile(path.join(projectPath, file), 'utf-8');
        docs.other.push({ name: file, content: content.slice(0, 5000) }); // Truncate
      } catch {}
    }
  } catch {}

  return docs;
}

/**
 * Detect app features based on dependencies and code patterns
 */
async function detectFeatures(projectPath, projectType) {
  const packageJson = await readPackageJson(projectPath);
  const deps = { ...packageJson.dependencies, ...packageJson.devDependencies };
  const features = [];

  // Camera
  if (deps['@capacitor/camera'] || deps['react-native-camera'] ||
      deps['expo-camera'] || deps['react-native-vision-camera']) {
    features.push({
      name: 'Camera',
      description: 'Take photos and capture images',
      icon: 'camera'
    });
  }

  // Geolocation
  if (deps['@capacitor/geolocation'] || deps['react-native-geolocation-service'] ||
      deps['expo-location'] || deps['@react-native-community/geolocation']) {
    features.push({
      name: 'Location Services',
      description: 'GPS and location tracking',
      icon: 'location'
    });
  }

  // Push Notifications
  if (deps['@capacitor/push-notifications'] || deps['react-native-push-notification'] ||
      deps['expo-notifications'] || deps['@react-native-firebase/messaging']) {
    features.push({
      name: 'Push Notifications',
      description: 'Real-time alerts and updates',
      icon: 'notification'
    });
  }

  // Barcode/QR Scanning
  if (deps['@capacitor-mlkit/barcode-scanning'] || deps['react-native-camera'] ||
      deps['expo-barcode-scanner'] || deps['react-native-qrcode-scanner']) {
    features.push({
      name: 'Barcode Scanner',
      description: 'Scan QR codes and barcodes',
      icon: 'barcode'
    });
  }

  // Biometrics
  if (deps['@capacitor-community/biometric-auth'] || deps['react-native-biometrics'] ||
      deps['expo-local-authentication']) {
    features.push({
      name: 'Biometric Authentication',
      description: 'Face ID and fingerprint login',
      icon: 'fingerprint'
    });
  }

  // Offline Support
  if (deps['@capacitor/filesystem'] || deps['@react-native-async-storage/async-storage'] ||
      deps['realm'] || deps['watermelondb']) {
    features.push({
      name: 'Offline Support',
      description: 'Works without internet connection',
      icon: 'offline'
    });
  }

  // Maps
  if (deps['@capacitor-community/google-maps'] || deps['react-native-maps'] ||
      deps['expo-maps']) {
    features.push({
      name: 'Maps Integration',
      description: 'Interactive maps and navigation',
      icon: 'map'
    });
  }

  // Payments
  if (deps['@stripe/stripe-react-native'] || deps['react-native-payments'] ||
      deps['expo-in-app-purchases']) {
    features.push({
      name: 'Secure Payments',
      description: 'In-app purchases and payments',
      icon: 'payment'
    });
  }

  // Analytics
  if (deps['@react-native-firebase/analytics'] || deps['expo-analytics'] ||
      deps['mixpanel-react-native']) {
    features.push({
      name: 'Analytics',
      description: 'Usage tracking and insights',
      icon: 'analytics'
    });
  }

  // Social Auth
  if (deps['@react-native-google-signin/google-signin'] ||
      deps['react-native-fbsdk-next'] || deps['expo-auth-session']) {
    features.push({
      name: 'Social Login',
      description: 'Sign in with Google, Apple, Facebook',
      icon: 'social'
    });
  }

  return features;
}

/**
 * Get app configuration from native config files
 */
async function getAppConfig(projectPath, projectType) {
  const config = {
    name: '',
    displayName: '',
    bundleId: '',
    version: '',
    platforms: []
  };

  // Check for Capacitor config
  for (const configFile of ['capacitor.config.ts', 'capacitor.config.json']) {
    try {
      const content = await fs.readFile(path.join(projectPath, configFile), 'utf-8');

      if (configFile.endsWith('.json')) {
        const json = JSON.parse(content);
        config.name = json.appName || '';
        config.bundleId = json.appId || '';
      } else {
        // Parse TypeScript config
        const appIdMatch = content.match(/appId:\s*['"]([^'"]+)['"]/);
        const appNameMatch = content.match(/appName:\s*['"]([^'"]+)['"]/);
        if (appIdMatch) config.bundleId = appIdMatch[1];
        if (appNameMatch) config.name = appNameMatch[1];
      }
      break;
    } catch {}
  }

  // Check for iOS Info.plist
  const infoPlistPaths = [
    'ios/App/App/Info.plist',
    'ios/*/Info.plist'
  ];

  for (const plistPath of infoPlistPaths) {
    try {
      const files = await glob(plistPath, { cwd: projectPath });
      if (files.length > 0) {
        config.platforms.push('ios');
        const content = await fs.readFile(path.join(projectPath, files[0]), 'utf-8');

        // Parse display name
        const displayNameMatch = content.match(/<key>CFBundleDisplayName<\/key>\s*<string>([^<]+)<\/string>/);
        if (displayNameMatch) {
          config.displayName = displayNameMatch[1];
        }

        // Parse version
        const versionMatch = content.match(/<key>CFBundleShortVersionString<\/key>\s*<string>([^<]+)<\/string>/);
        if (versionMatch && !versionMatch[1].includes('$')) {
          config.version = versionMatch[1];
        }
        break;
      }
    } catch {}
  }

  // Check for Android
  if (await pathExists(path.join(projectPath, 'android'))) {
    config.platforms.push('android');
  }

  // Check for app.json (Expo)
  try {
    const appJson = await fs.readFile(path.join(projectPath, 'app.json'), 'utf-8');
    const app = JSON.parse(appJson);
    if (app.expo) {
      config.name = app.expo.name || config.name;
      config.bundleId = app.expo.ios?.bundleIdentifier || config.bundleId;
      config.version = app.expo.version || config.version;
    }
  } catch {}

  return config;
}

/**
 * Check if path exists
 */
async function pathExists(p) {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

/**
 * @typedef {Object} ProjectInfo
 * @property {string} type - Project type (vue-capacitor, react-native, expo)
 * @property {string} path - Absolute path to project
 * @property {string} name - App name
 * @property {string} displayName - Display name for App Store
 * @property {string} bundleId - Bundle identifier
 * @property {string} version - App version
 * @property {string} description - Short description
 * @property {Object} documentation - Gathered documentation
 * @property {Array} features - Detected features
 * @property {Object} dependencies - NPM dependencies
 * @property {Object} appConfig - Native app configuration
 */
