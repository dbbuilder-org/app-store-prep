#!/usr/bin/env node

/**
 * AppStore Prep - Automated App Store asset generation
 *
 * Generates screenshots, descriptions, keywords, and images
 * for TestFlight/App Store submission using AI.
 *
 * Supports: Vue/Capacitor and React Native projects
 *
 * Usage: appstore-prep <source-folder>
 */

import { Command } from 'commander';
import chalk from 'chalk';
import ora from 'ora';
import path from 'path';
import fs from 'fs/promises';
import { fileURLToPath } from 'url';

import { analyzeProject } from './analyzer.js';
import { generateAppStoreText } from './generators/textGenerator.js';
import { generateScreenshots } from './generators/screenshotGenerator.js';
import { generateAppIcon } from './generators/iconGenerator.js';
import { createOutputBundle } from './output/bundler.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const program = new Command();

program
  .name('appstore-prep')
  .description('Generate App Store assets from your app source code')
  .version('1.0.0')
  .argument('<source-folder>', 'Path to app source folder')
  .option('-o, --output <dir>', 'Output directory', './appstore-assets')
  .option('--skip-screenshots', 'Skip screenshot generation')
  .option('--skip-icon', 'Skip app icon generation')
  .option('--locale <locale>', 'Primary locale', 'en-US')
  .option('--dry-run', 'Analyze only, do not generate assets')
  .action(async (sourceFolder, options) => {
    console.log(chalk.bold.blue('\n🚀 AppStore Prep - Asset Generator\n'));

    const absolutePath = path.resolve(sourceFolder);

    // Validate source folder exists
    try {
      await fs.access(absolutePath);
    } catch {
      console.error(chalk.red(`Error: Source folder not found: ${absolutePath}`));
      process.exit(1);
    }

    const spinner = ora('Analyzing project...').start();

    try {
      // Step 1: Analyze the project
      const projectInfo = await analyzeProject(absolutePath);
      spinner.succeed(`Detected ${chalk.cyan(projectInfo.type)} project: ${chalk.bold(projectInfo.name)}`);

      console.log(chalk.gray(`  Bundle ID: ${projectInfo.bundleId}`));
      console.log(chalk.gray(`  Version: ${projectInfo.version}`));
      console.log(chalk.gray(`  Features detected: ${projectInfo.features.length}`));

      if (options.dryRun) {
        console.log(chalk.yellow('\n--dry-run specified, skipping asset generation\n'));
        console.log(chalk.bold('Project Analysis:'));
        console.log(JSON.stringify(projectInfo, null, 2));
        return;
      }

      // Step 2: Generate App Store text content
      spinner.start('Generating App Store text content...');
      const textContent = await generateAppStoreText(projectInfo, options.locale);
      spinner.succeed('Generated App Store text content');

      // Step 3: Generate screenshots (unless skipped)
      let screenshots = [];
      if (!options.skipScreenshots) {
        spinner.start('Generating App Store screenshots...');
        screenshots = await generateScreenshots(projectInfo, textContent);
        spinner.succeed(`Generated ${screenshots.length} screenshots`);
      }

      // Step 4: Generate app icon variations (unless skipped)
      let icons = [];
      if (!options.skipIcon) {
        spinner.start('Generating app icon variations...');
        icons = await generateAppIcon(projectInfo);
        spinner.succeed('Generated app icon variations');
      }

      // Step 5: Create output bundle
      spinner.start('Creating output bundle...');
      const outputPath = path.resolve(options.output);
      await createOutputBundle({
        projectInfo,
        textContent,
        screenshots,
        icons,
        outputPath,
        locale: options.locale
      });
      spinner.succeed(`Assets saved to ${chalk.green(outputPath)}`);

      // Summary
      console.log(chalk.bold.green('\n✅ App Store assets generated successfully!\n'));
      console.log(chalk.bold('Generated files:'));
      console.log(`  📝 metadata.json - App Store text content`);
      console.log(`  📝 description.txt - Full app description`);
      console.log(`  📝 keywords.txt - Search keywords`);
      console.log(`  📝 whats-new.txt - Release notes`);
      if (screenshots.length > 0) {
        console.log(`  📸 screenshots/ - ${screenshots.length} device screenshots`);
      }
      if (icons.length > 0) {
        console.log(`  🎨 icons/ - App icon variations`);
      }
      console.log(`\n📁 Output: ${outputPath}\n`);

    } catch (error) {
      spinner.fail('Asset generation failed');
      console.error(chalk.red(`\nError: ${error.message}`));
      if (process.env.DEBUG) {
        console.error(error.stack);
      }
      process.exit(1);
    }
  });

program.parse();
