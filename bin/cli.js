#!/usr/bin/env node
import { Command } from 'commander';
import prompts from 'prompts';
import { copyTemplate } from './copyTemplate.js';
import path from 'path';
import fs from 'fs-extra';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const { version } = require('../package.json');
const program = new Command();
program
    .name('create-sbc-app')
    .description('Create a new SBC App Kit project with an opinionated template')
    .version(version)
    .argument('[project-directory]', 'Directory to create the new app in')
    .option('-t, --template <template>', 'Template to use: react, react-dynamic, react-para, or react-turnkey')
    .option('-c, --chain <chain>', 'Chain to use: baseSepolia or base')
    .option('--api-key <apiKey>', 'Your SBC API key for immediate configuration')
    .option('--wallet <wallet>', 'Wallet integration (not yet implemented)')
    .addHelpText('after', `
Examples:
  $ create-sbc-app my-app
  $ create-sbc-app my-app --template react --chain baseSepolia
  $ create-sbc-app my-app --template react --api-key your-api-key

Available Templates:
  - react           React + Vite template with SBC integration
  - react-dynamic   React + Vite with Dynamic wallet integration
  - react-para      React + Vite with Para wallet integration
  - react-turnkey   React + Vite + Express backend with Turnkey embedded wallets

Available Chains:
  - baseSepolia     Base Sepolia testnet (default)
  - base            Base mainnet
`)
    .action(async (dir, options) => {
    if (options.wallet) {
        console.log('Wallet integration not yet implemented.');
        process.exit(0);
    }
    const templateChoices = [
        { title: 'React', value: 'react' },
        { title: 'React (Dynamic wallet)', value: 'react-dynamic' },
        { title: 'React (Para wallet)', value: 'react-para' },
        { title: 'React (Turnkey embedded wallet + Backend)', value: 'react-turnkey' }
    ];
    const chainChoices = [
        { title: 'Base Sepolia (testnet)', value: 'baseSepolia' },
        { title: 'Base (mainnet)', value: 'base' }
    ];
    // Use provided argument or prompt for project directory
    let projectDir = dir && dir.trim() ? dir.trim() : '';
    if (!projectDir) {
        const res = await prompts({
            type: 'text',
            name: 'dir',
            message: 'Project directory:'
        });
        if (!res.dir || !res.dir.trim()) {
            console.log('Project directory is required.');
            process.exit(1);
        }
        projectDir = res.dir.trim();
    }
    // Use provided option or prompt for template
    let template = options.template && ['react', 'react-dynamic', 'react-para', 'react-turnkey'].includes(options.template) ? options.template : '';
    if (!template) {
        const res = await prompts({
            type: 'select',
            name: 'template',
            message: 'Which template?',
            choices: templateChoices
        });
        if (res.template === undefined) {
            console.log('Template selection is required.');
            process.exit(1);
        }
        template = res.template; // The value is already what we want from the choices
        if (!template || !['react', 'react-dynamic', 'react-para', 'react-turnkey'].includes(template)) {
            console.log('Template selection is required.');
            process.exit(1);
        }
    }
    // Use provided option or prompt for chain
    let chain = options.chain && ['baseSepolia', 'base'].includes(options.chain) ? options.chain : '';
    if (!chain) {
        const res = await prompts({
            type: 'select',
            name: 'chain',
            message: 'Which chain?',
            choices: chainChoices,
            initial: 0
        });
        if (res.chain === undefined) {
            console.log('Chain selection is required.');
            process.exit(1);
        }
        chain = res.chain;
        if (!chain || !['baseSepolia', 'base'].includes(chain)) {
            console.log('Chain selection is required.');
            process.exit(1);
        }
    }
    // Use provided option or prompt for API key
    let apiKey = options.apiKey && options.apiKey.trim() ? options.apiKey.trim() : '';
    if (!apiKey) {
        const res = await prompts({
            type: 'text',
            name: 'apiKey',
            message: 'Your SBC API key (or leave empty to set later):'
        });
        apiKey = res.apiKey ? res.apiKey.trim() : 'your-sbc-api-key';
    }
    const targetDir = path.resolve(process.cwd(), projectDir);
    const templateDir = path.resolve(__dirname, '../templates', template);
    if (fs.existsSync(targetDir)) {
        const res = await prompts({
            type: 'confirm',
            name: 'overwrite',
            message: `Directory ${projectDir} already exists. Overwrite?`,
            initial: false
        });
        if (!res.overwrite) {
            console.log('Aborted.');
            process.exit(0);
        }
        await fs.remove(targetDir);
    }
    await copyTemplate(templateDir, targetDir, {
        projectName: projectDir,
        chain: chain,
        apiKey: apiKey
    });
    // Ensure SBC logo exists in public/ for all templates
    try {
        const publicDir = path.join(targetDir, 'public');
        await fs.ensureDir(publicDir);
        const sourceLogo = path.resolve(__dirname, '../templates/react/public/sbc-logo.png');
        const destLogo = path.join(publicDir, 'sbc-logo.png');
        if (!(await fs.pathExists(destLogo)) && (await fs.pathExists(sourceLogo))) {
            await fs.copy(sourceLogo, destLogo);
        }
    }
    catch { }
    // If .env.template exists, ensure apiKey placeholder is applied (copyTemplate already replaces)
    // Also, create a default .env if none exists to make onboarding faster
    try {
        const envTemplatePath = path.join(targetDir, '.env.template');
        const envPath = path.join(targetDir, '.env');
        if (await fs.pathExists(envTemplatePath) && !(await fs.pathExists(envPath))) {
            await fs.copy(envTemplatePath, envPath);
        }
    }
    catch { }
    console.log(`\nSuccess! Created ${projectDir} using the ${template} template.`);
    console.log(`\nNext steps:`);
    console.log(`  cd ${projectDir}`);
    if (!options.apiKey && apiKey === 'your-sbc-api-key') {
        console.log(`  # Edit .env and add your SBC API key`);
    }
    console.log(`  pnpm install # or npm install`);
    console.log('  pnpm dev     # or npm run dev');
    console.log('\nHappy hacking!');
});
program.parse();
