#!/usr/bin/env node

/**
 * EJS和Liquid模板语法检查器CLI
 */

const { Command } = require('commander');
const fs = require('fs');
const path = require('path');
const glob = require('glob');
const chalk = require('chalk');

class TemplateLinterCLI {
  constructor() {
    this.program = new Command();
    this.setupCommands();
  }

  setupCommands() {
    this.program
      .name('cupshe-lint')
      .description('Cupshe模板语法检查器 - 支持EJS和Liquid')
      .version('1.0.0');

    // 主要的 lint 命令
    this.program
      .command('lint [files...]')
      .description('检查EJS和Liquid文件')
      .option('--fix', '自动修复可修复的问题')
      .option('--ext <extensions>', '文件扩展名', '.ejs,.liquid,.html')
      .option('-f, --format <format>', '输出格式 (text|json)', 'text')
      .option('--quiet', '只显示错误，不显示警告')
      .action(this.lintCommand.bind(this));

    // 默认命令 - 当没有指定子命令时执行lint
    this.program
      .arguments('[files...]')
      .option('--fix', '自动修复可修复的问题')
      .option('--ext <extensions>', '文件扩展名', '.ejs,.liquid,.html')
      .option('-f, --format <format>', '输出格式 (text|json)', 'text')
      .option('--quiet', '只显示错误，不显示警告')
      .action((files, options) => {
        // 如果没有指定子命令，默认执行lint
        this.lintCommand(files, options);
      });

    this.program.parse();
  }

  async lintCommand(files, options) {
    try {
      console.log('正在初始化...');
      
      // 解析文件列表
      const targetFiles = await this.resolveFiles(files, options);
      
      if (targetFiles.length === 0) {
        console.log(chalk.red('没有找到要检查的文件'));
        process.exit(1);
      }

      console.log(`正在检查 ${targetFiles.length} 个文件...`);
      
      // 简单的文件检查
      const results = await this.simpleCheck(targetFiles, options);
      
      // 生成报告
      this.generateReport(results, options);
      
      // 确定退出码
      const exitCode = this.determineExitCode(results, options);
      process.exit(exitCode);
      
    } catch (error) {
      console.error(chalk.red('错误:'), error.message);
      console.error(error.stack);
      process.exit(1);
    }
  }

  async resolveFiles(files, options) {
    const extensions = options.ext.split(',').map(ext => ext.trim());
    const patterns = [];
    
    if (files.length === 0) {
      // 自动查找项目中的views文件夹
      const viewsPaths = this.findViewsDirectories(process.cwd());
      
      if (viewsPaths.length > 0) {
        console.log(chalk.blue(`找到 ${viewsPaths.length} 个views目录:`));
        viewsPaths.forEach(viewsPath => {
          console.log(chalk.gray(`  - ${path.relative(process.cwd(), viewsPath)}`));
          patterns.push(path.join(viewsPath, '**/*{' + extensions.join(',') + '}'));
        });
      } else {
        console.log(chalk.yellow('未找到views目录，扫描当前目录下的模板文件...'));
        // 如果没有找到views文件夹，则扫描当前目录
        patterns.push('**/*{' + extensions.join(',') + '}');
      }
    } else {
      files.forEach(file => {
        if (fs.existsSync(file)) {
          const stat = fs.statSync(file);
          if (stat.isDirectory()) {
            patterns.push(path.join(file, '**/*{' + extensions.join(',') + '}'));
          } else {
            patterns.push(file);
          }
        }
      });
    }
    
    const allFiles = [];
    for (const pattern of patterns) {
      const matchedFiles = glob.sync(pattern, { 
        ignore: ['**/node_modules/**', '**/.*/**'] 
      });
      allFiles.push(...matchedFiles);
    }
    
    // 去重并过滤存在的文件
    return [...new Set(allFiles)].filter(file => fs.existsSync(file));
  }

  /**
   * 递归查找项目中的views目录
   * @param {string} startDir 开始搜索的目录
   * @param {number} maxDepth 最大搜索深度
   * @returns {string[]} views目录路径数组
   */
  findViewsDirectories(startDir, maxDepth = 3) {
    const viewsDirs = [];
    
    const searchDir = (dir, currentDepth = 0) => {
      if (currentDepth > maxDepth) return;
      
      try {
        const items = fs.readdirSync(dir);
        
        for (const item of items) {
          // 跳过隐藏文件夹和node_modules
          if (item.startsWith('.') || item === 'node_modules') continue;
          
          const itemPath = path.join(dir, item);
          const stat = fs.statSync(itemPath);
          
          if (stat.isDirectory()) {
            // 如果是views目录，添加到结果中
            if (item === 'views' || item === 'templates') {
              viewsDirs.push(itemPath);
            } else {
              // 递归搜索子目录
              searchDir(itemPath, currentDepth + 1);
            }
          }
        }
      } catch (error) {
        // 忽略权限错误等
      }
    };
    
    searchDir(startDir);
    return viewsDirs;
  }

  async simpleCheck(files, options) {
    const results = [];
    
    for (const file of files) {
      try {
        console.log(`检查文件: ${file}`);
        const content = await fs.promises.readFile(file, 'utf8');
        
        // 简单的语法检查
        const issues = this.basicSyntaxCheck(content, file);
        
        results.push({
          file,
          issues,
          stats: {
            lines: content.split('\n').length,
            characters: content.length
          }
        });
        
      } catch (error) {
        console.error(`读取文件 ${file} 失败:`, error.message);
        results.push({
          file,
          issues: [{
            rule: 'file-error',
            message: `文件读取失败: ${error.message}`,
            position: { line: 1, column: 1 },
            severity: 'error'
          }],
          stats: { lines: 0, characters: 0 }
        });
      }
    }
    
    return results;
  }

  basicSyntaxCheck(content, file) {
    const issues = [];
    const lines = content.split('\n');
    const fileExt = path.extname(file).toLowerCase();
    
    // 根据文件类型选择检查策略
    if (fileExt === '.ejs') {
      return this.checkEJSTemplate(content, file, lines);
    } else if (fileExt === '.liquid') {
      return this.checkLiquidTemplate(content, file, lines);
    } else {
      // HTML或其他文件，使用通用检查
      return this.checkHTMLTemplate(content, file, lines);
    }
  }

  /**
   * 检查EJS模板文件
   */
  checkEJSTemplate(content, file, lines) {
    const issues = [];
    
    // EJS特有的检查
    issues.push(...this.checkEJSSyntax(content, file, lines));
    
    // 通用HTML检查
    issues.push(...this.checkHTMLTemplate(content, file, lines));
    
    return issues;
  }

  /**
   * 检查Liquid模板文件
   */
  checkLiquidTemplate(content, file, lines) {
    const issues = [];
    
    // Liquid特有的检查
    issues.push(...this.checkLiquidSyntax(content, file, lines));
    
    // 通用HTML检查
    issues.push(...this.checkHTMLTemplate(content, file, lines));
    
    return issues;
  }

  /**
   * EJS语法检查
   */
  checkEJSSyntax(content, file, lines) {
    const issues = [];
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const lineNumber = i + 1;
      
      // 检查EJS标签匹配
      const ejsOpenTags = (line.match(/<%(?!%)/g) || []).length;
      const ejsCloseTags = (line.match(/%>(?!%)/g) || []).length;
      
      if (ejsOpenTags !== ejsCloseTags) {
        const position = line.indexOf('<%') !== -1 ? line.indexOf('<%') + 1 : line.indexOf('%>') + 1;
        issues.push({
          rule: 'ejs-tag-matching',
          message: 'EJS标签不匹配',
          position: { line: lineNumber, column: position },
          severity: 'error'
        });
      }
      
      // 检查EJS表达式语法
      const ejsExpressions = line.match(/<%=?\s*([^%]+)\s*%>/g);
      if (ejsExpressions) {
        for (const expr of ejsExpressions) {
          const exprContent = expr.match(/<%=?\s*([^%]+)\s*%>/)?.[1];
          if (exprContent) {
            // 检查常见的JavaScript语法错误
            if (exprContent.includes('console.log')) {
              const position = line.indexOf(expr) + 1;
              issues.push({
                rule: 'no-console',
                message: 'EJS表达式中不建议使用console.log',
                position: { line: lineNumber, column: position },
                severity: 'warning'
              });
            }
            
            // 检查未定义的变量（简单检查）
            if (exprContent.match(/\bundefined\b/)) {
              const position = line.indexOf(expr) + 1;
              issues.push({
                rule: 'undefined-variable',
                message: 'EJS表达式中可能包含未定义的变量',
                position: { line: lineNumber, column: position },
                severity: 'warning'
              });
            }
          }
        }
      }
      
      // 检查EJS包含语法
      const includeMatch = line.match(/<%\s*include\s*\(\s*['"`]([^'"`]+)['"`]\s*\)\s*%>/);
      if (includeMatch) {
        const includePath = includeMatch[1];
        // 这里可以检查包含的文件是否存在
        if (!includePath.startsWith('/') && !includePath.startsWith('./')) {
          const position = line.indexOf(includeMatch[0]) + 1;
          issues.push({
            rule: 'ejs-include-path',
            message: 'EJS include路径建议使用相对路径或绝对路径',
            position: { line: lineNumber, column: position },
            severity: 'warning'
          });
        }
      }
    }
    
    return issues;
  }

  /**
   * Liquid语法检查
   */
  checkLiquidSyntax(content, file, lines) {
    const issues = [];
    const liquidTagStack = [];
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const lineNumber = i + 1;
      
      // 检查Liquid标签
      const liquidTags = line.match(/\{\%\s*(\w+)[^%]*\%\}/g);
      if (liquidTags) {
        for (const tag of liquidTags) {
          const tagMatch = tag.match(/\{\%\s*(\w+)/);
          const tagName = tagMatch ? tagMatch[1] : '';
          const position = line.indexOf(tag) + 1;
          
          // 检查需要闭合的Liquid标签
          const blockTags = ['if', 'unless', 'case', 'for', 'capture', 'comment', 'raw', 'tablerow'];
          const endTags = ['endif', 'endunless', 'endcase', 'endfor', 'endcapture', 'endcomment', 'endraw', 'endtablerow'];
          
          if (blockTags.includes(tagName)) {
            liquidTagStack.push({ name: tagName, line: lineNumber, column: position });
          } else if (endTags.includes(tagName)) {
            const expectedStart = tagName.replace('end', '');
            if (liquidTagStack.length > 0 && liquidTagStack[liquidTagStack.length - 1].name === expectedStart) {
              liquidTagStack.pop();
            } else {
              issues.push({
                rule: 'liquid-tag-matching',
                message: `未匹配的Liquid结束标签: {% ${tagName} %}`,
                position: { line: lineNumber, column: position },
                severity: 'error'
              });
            }
          }
          
          // 检查Liquid语法错误
          if (tagName === 'if' && !tag.match(/\{\%\s*if\s+\w+/)) {
            issues.push({
              rule: 'liquid-syntax',
              message: 'Liquid if标签缺少条件表达式',
              position: { line: lineNumber, column: position },
              severity: 'error'
            });
          }
        }
      }
      
      // 检查Liquid输出标签
      const liquidOutputs = line.match(/\{\{\s*([^}]+)\s*\}\}/g);
      if (liquidOutputs) {
        for (const output of liquidOutputs) {
          const outputContent = output.match(/\{\{\s*([^}]+)\s*\}\}/)?.[1];
          if (outputContent) {
            // 检查过滤器语法
            if (outputContent.includes('|')) {
              const filters = outputContent.split('|').slice(1);
              for (const filter of filters) {
                const filterName = filter.trim().split(/\s+/)[0];
                // 检查常见的过滤器拼写错误
                const commonFilters = ['date', 'capitalize', 'downcase', 'upcase', 'strip', 'truncate', 'default'];
                if (filterName && !commonFilters.includes(filterName) && filterName.length < 15) {
                  const position = line.indexOf(output) + 1;
                  issues.push({
                    rule: 'liquid-filter',
                    message: `可能的Liquid过滤器拼写错误: ${filterName}`,
                    position: { line: lineNumber, column: position },
                    severity: 'warning'
                  });
                }
              }
            }
          }
        }
      }
    }
    
    // 检查未闭合的Liquid标签
    for (const unclosedTag of liquidTagStack) {
      issues.push({
        rule: 'liquid-tag-matching',
        message: `未闭合的Liquid标签: {% ${unclosedTag.name} %}`,
        position: { line: unclosedTag.line, column: unclosedTag.column },
        severity: 'error'
      });
    }
    
    return issues;
  }

  /**
   * 通用HTML模板检查
   */
  checkHTMLTemplate(content, file, lines) {
    const issues = [];
    
    // 检查未闭合的标签
    const tagStack = [];
    const selfClosingTags = ['img', 'br', 'hr', 'input', 'meta', 'link', 'area', 'base', 'col', 'embed', 'source', 'track', 'wbr'];
    const specialTags = ['!doctype', '!--', '?xml']; // DOCTYPE、注释、XML声明等特殊标签
    
    let htmlClosed = false;
    let bodyEndLine = -1;
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const lineNumber = i + 1;
      
      // 检查HTML结构
      if (line.includes('</html>')) {
        htmlClosed = true;
      }
      if (line.includes('</body>')) {
        bodyEndLine = lineNumber;
      }
      
      // 检查不完整的标签（以<开头但不以>结尾的行）
      const incompleteTagMatch = line.match(/<[^>]*$/);
      if (incompleteTagMatch && !line.includes('<%') && !line.includes('{%')) {
        issues.push({
          rule: 'incomplete-tag',
          message: `不完整的标签: ${incompleteTagMatch[0]}`,
          position: { line: lineNumber, column: line.indexOf('<') + 1 },
          severity: 'error'
        });
      }
      
      // 检查body外部的DOM标签
      if (bodyEndLine > 0 && lineNumber > bodyEndLine && !htmlClosed) {
        const domTagMatch = line.match(/<[^!?\/][^>]*>/);
        if (domTagMatch) {
          issues.push({
            rule: 'dom-outside-body',
            message: 'DOM标签不应该出现在</body>标签之后',
            position: { line: lineNumber, column: line.indexOf('<') + 1 },
            severity: 'error'
          });
        }
      }
      
      // 检查HTML结构外的内容
      if (htmlClosed && line.trim() && !line.trim().startsWith('<!--')) {
        // 检查是否是标签
        if (line.includes('<') || line.match(/^[a-zA-Z]/)) {
          issues.push({
            rule: 'content-outside-html',
            message: '内容不应该出现在</html>标签之后',
            position: { line: lineNumber, column: 1 },
            severity: 'error'
          });
        }
      }
      
      // 简单的HTML标签匹配
      const tagMatches = line.match(/<\/?[^>]+>/g);
      if (tagMatches) {
        for (const tag of tagMatches) {
          const tagPosition = line.indexOf(tag) + 1;
          
          // 跳过特殊标签（DOCTYPE、注释等）
          const isSpecialTag = specialTags.some(special => 
            tag.toLowerCase().includes(special)
          );
          if (isSpecialTag) {
            continue;
          }
          
          // 跳过EJS和Liquid标签
          if (tag.includes('<%') || tag.includes('%>') || tag.includes('{%') || tag.includes('{{')) {
            continue;
          }
          
          if (tag.startsWith('</')) {
            // 结束标签
            const tagName = tag.match(/<\/([^>\s]+)/)?.[1];
            if (tagName && tagStack.length > 0 && tagStack[tagStack.length - 1].name === tagName) {
              tagStack.pop();
            } else if (tagName) {
              // 检查是否是错误的开始标签（应该是结束标签）
              const wrongStartTag = tagStack.find(t => t.name === tagName);
              if (wrongStartTag) {
                issues.push({
                  rule: 'tag-matching',
                  message: `标签顺序错误，期望 </${tagStack[tagStack.length - 1].name}> 但找到 ${tag}`,
                  position: { line: lineNumber, column: tagPosition },
                  severity: 'error'
                });
              } else {
                issues.push({
                  rule: 'tag-matching',
                  message: `未匹配的结束标签: ${tag}`,
                  position: { line: lineNumber, column: tagPosition },
                  severity: 'error'
                });
              }
            }
          } else if (!tag.endsWith('/>')) {
            // 开始标签（非自闭合）
            const tagName = tag.match(/<([^>\s]+)/)?.[1];
            if (tagName && !selfClosingTags.includes(tagName.toLowerCase())) {
              tagStack.push({ name: tagName, line: lineNumber, column: tagPosition });
            }
          }
        }
      }
      
      // 检查img标签缺少alt属性
      const imgMatch = line.match(/<img[^>]*>/g);
      if (imgMatch) {
        for (const img of imgMatch) {
          if (!img.includes('alt=')) {
            const imgPosition = line.indexOf(img) + 1;
            issues.push({
              rule: 'img-alt',
              message: 'img标签缺少alt属性',
              position: { line: lineNumber, column: imgPosition },
              severity: 'warning'
            });
          }
        }
      }
    }
    
    // 检查未闭合的标签
    for (const unclosedTag of tagStack) {
      issues.push({
        rule: 'tag-matching',
        message: `未闭合的标签: <${unclosedTag.name}>`,
        position: { line: unclosedTag.line, column: unclosedTag.column },
        severity: 'error'
      });
    }
    
    return issues;
  }

  generateReport(results, options) {
    if (options.format === 'json') {
      console.log(JSON.stringify(results, null, 2));
      return;
    }

    let totalIssues = 0;
    let totalErrors = 0;
    let totalWarnings = 0;

    for (const result of results) {
      if (result.issues.length > 0) {
        console.log(chalk.underline(`\n${result.file}`));
        
        // 读取文件内容以显示出错的行
        let fileLines = [];
        try {
          const content = require('fs').readFileSync(result.file, 'utf8');
          fileLines = content.split('\n');
        } catch (error) {
          // 如果读取失败，继续处理
        }
        
        for (const issue of result.issues) {
          totalIssues++;
          
          const lineNumber = issue.position.line;
          const columnNumber = issue.position.column;
          
          // 获取出错的那一行代码
          const errorLine = fileLines[lineNumber - 1] || '';
          const trimmedLine = errorLine.trim();
          
          if (issue.severity === 'error') {
            totalErrors++;
            if (!options.quiet) {
              console.log(chalk.red(`  ${lineNumber}:${columnNumber}  error    ${issue.message}  ${issue.rule || ''}`));
              if (trimmedLine) {
                console.log(chalk.gray(`    ${lineNumber} | ${trimmedLine}`));
                // 显示错误位置的指示符
                const spaces = ' '.repeat(String(lineNumber).length + 3 + columnNumber - 1);
                console.log(chalk.red(`    ${spaces}^`));
              }
            }
          } else if (issue.severity === 'warning') {
            totalWarnings++;
            if (!options.quiet) {
              console.log(chalk.yellow(`  ${lineNumber}:${columnNumber}  warning  ${issue.message}  ${issue.rule || ''}`));
              if (trimmedLine) {
                console.log(chalk.gray(`    ${lineNumber} | ${trimmedLine}`));
                // 显示警告位置的指示符
                const spaces = ' '.repeat(String(lineNumber).length + 3 + columnNumber - 1);
                console.log(chalk.yellow(`    ${spaces}^`));
              }
            }
          }
        }
      }
    }

    // 输出统计信息
    console.log('\n' + '='.repeat(50));
    if (totalErrors > 0) {
      console.log(chalk.red(`✗ ${totalErrors} 个错误`));
    }
    if (totalWarnings > 0) {
      console.log(chalk.yellow(`⚠ ${totalWarnings} 个警告`));
    }
    if (totalIssues === 0) {
      console.log(chalk.green('✓ 没有发现问题'));
    }
  }

  determineExitCode(results, options) {
    const hasErrors = results.some(result => 
      result.issues.some(issue => issue.severity === 'error')
    );
    
    return hasErrors ? 1 : 0;
  }

  getDefaultConfig() {
    return {
      rules: {
        'tag-matching': 'error',
        'syntax-validation': 'error',
        'javascript-syntax': 'warning'
      }
    };
  }
}

// 如果直接运行此文件，启动CLI
if (require.main === module) {
  new TemplateLinterCLI();
}

module.exports = TemplateLinterCLI;