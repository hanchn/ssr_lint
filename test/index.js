#!/usr/bin/env node

/**
 * 简单的测试脚本
 */

const fs = require('fs');
const path = require('path');

console.log('🧪 运行基础测试...');

// 测试1: 检查CLI文件是否存在
const cliPath = path.join(__dirname, '../src/cli/index.js');
if (!fs.existsSync(cliPath)) {
  console.error('❌ CLI文件不存在');
  process.exit(1);
}

// 测试2: 检查CLI文件是否可执行
try {
  const cliContent = fs.readFileSync(cliPath, 'utf8');
  if (!cliContent.startsWith('#!/usr/bin/env node')) {
    console.error('❌ CLI文件缺少shebang');
    process.exit(1);
  }
} catch (error) {
  console.error('❌ 无法读取CLI文件:', error.message);
  process.exit(1);
}

// 测试3: 检查package.json配置
const packagePath = path.join(__dirname, '../package.json');
try {
  const packageJson = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
  
  if (!packageJson.bin) {
    console.error('❌ package.json缺少bin配置');
    process.exit(1);
  }
  
  if (!packageJson.bin['ejs-lint']) {
    console.error('❌ package.json缺少ejs-lint命令配置');
    process.exit(1);
  }
  
} catch (error) {
  console.error('❌ 无法读取package.json:', error.message);
  process.exit(1);
}

console.log('✅ 所有基础测试通过!');
console.log('📦 包已准备好发布到NPM');