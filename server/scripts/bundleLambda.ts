import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

async function bundle() {
  console.log('⚡ Bundling Holdfast backend with esbuild for AWS Lambda...');

  const distDir = path.resolve('dist');
  if (!fs.existsSync(distDir)) {
    fs.mkdirSync(distDir, { recursive: true });
  }

  // 1. Bundle TypeScript into a single index.js file
  await build({
    entryPoints: ['src/lambda.ts'],
    bundle: true,
    platform: 'node',
    target: 'node20',
    format: 'cjs',
    outfile: 'dist/index.js',
    sourcemap: false,
    minify: true,
  });

  console.log('📦 Compressing into dist/holdfast-lambda.zip using native PowerShell...');

  // 2. Compress into holdfast-lambda.zip using native PowerShell
  execSync(
    'powershell -Command "Compress-Archive -Path dist/index.js -DestinationPath dist/holdfast-lambda.zip -Force"',
    { stdio: 'inherit' }
  );

  const stats = fs.statSync('dist/holdfast-lambda.zip');
  const sizeMb = (stats.size / 1024 / 1024).toFixed(2);
  console.log('✅ Build Complete!');
  console.log(`   - File: dist/holdfast-lambda.zip (${sizeMb} MB)`);
  console.log(`   - Lambda Handler: index.handler`);
  console.log(`   - Ready for 1-click upload to AWS Lambda!`);
}

bundle().catch(console.error);
