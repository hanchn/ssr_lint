/**
 * JavaScript语法检查规则
 * 使用acorn解析器检查JavaScript代码语法
 */

const BaseRule = require('./base');
const { NODE_TYPES } = require('../core/parser');
const acorn = require('acorn');

class JavaScriptSyntaxRule extends BaseRule {
  constructor(config = {}) {
    super(config);
    this.parserOptions = {
      ecmaVersion: 2020,
      sourceType: 'script',
      allowReturnOutsideFunction: true,
      allowImportExportEverywhere: true,
      allowHashBang: true
    };
  }

  validate(node, context) {
    const issues = [];
    
    switch (node.type) {
      case NODE_TYPES.EJS_EXPRESSION:
      case NODE_TYPES.EJS_SCRIPTLET:
        issues.push(...this.checkJavaScriptCode(node.value, node.position, 'EJS'));
        break;
      
      case NODE_TYPES.LIQUID_OUTPUT:
        // Liquid输出中可能包含JavaScript表达式
        issues.push(...this.checkLiquidExpression(node.value, node.position));
        break;
    }

    // 递归检查子节点
    if (node.children) {
      for (const child of node.children) {
        issues.push(...this.validate(child, context));
      }
    }

    return issues;
  }

  checkJavaScriptCode(code, position, context) {
    const issues = [];
    
    if (!code || code.trim() === '') {
      return issues;
    }

    try {
      // 尝试解析JavaScript代码
      const wrappedCode = this.wrapCodeForParsing(code, context);
      acorn.parse(wrappedCode, this.parserOptions);
      
      // 如果解析成功，进行额外的代码质量检查
      issues.push(...this.checkCodeQuality(code, position, context));
      
    } catch (error) {
      // 解析失败，报告语法错误
      issues.push(this.createIssue(
        `${context}代码语法错误: ${this.formatSyntaxError(error.message)}`,
        position,
        'error'
      ));
    }

    return issues;
  }

  checkLiquidExpression(code, position) {
    const issues = [];
    
    // 简单检查Liquid表达式中的JavaScript部分
    const jsPattern = /\|\s*(\w+):/g;
    let match;
    
    while ((match = jsPattern.exec(code)) !== null) {
      const filterName = match[1];
      // 检查常见的过滤器
      const commonFilters = [
        'date', 'default', 'escape', 'first', 'last', 'join', 'map',
        'reverse', 'size', 'sort', 'split', 'strip', 'truncate', 'upcase', 'downcase'
      ];
      
      if (!commonFilters.includes(filterName)) {
        issues.push(this.createIssue(
          `未知的Liquid过滤器: ${filterName}`,
          position,
          'warning'
        ));
      }
    }

    return issues;
  }

  wrapCodeForParsing(code, context) {
    // 根据上下文包装代码以便解析
    if (context === 'EJS') {
      // EJS表达式通常是表达式，需要包装在函数中
      if (code.trim().startsWith('if') || code.trim().startsWith('for') || 
          code.trim().startsWith('while') || code.trim().includes('{')) {
        // 看起来像语句
        return `(function() { ${code} })()`;
      } else {
        // 看起来像表达式
        return `(${code})`;
      }
    }
    
    return code;
  }

  checkCodeQuality(code, position, context) {
    const issues = [];
    
    // 检查常见的代码质量问题
    
    // 1. 使用 == 而不是 ===
    if (code.includes('==') && !code.includes('===')) {
      issues.push(this.createIssue(
        '建议使用严格相等运算符 === 而不是 ==',
        position,
        'warning',
        {
          type: 'replace',
          text: code.replace(/(?<!!)={2}(?!=)/g, '===')
        }
      ));
    }

    // 2. 使用 != 而不是 !==
    if (code.includes('!=') && !code.includes('!==')) {
      issues.push(this.createIssue(
        '建议使用严格不等运算符 !== 而不是 !=',
        position,
        'warning',
        {
          type: 'replace',
          text: code.replace(/!={1}(?!=)/g, '!==')
        }
      ));
    }

    // 3. 检查未声明的变量（简单检查）
    const varPattern = /\b([a-zA-Z_$][a-zA-Z0-9_$]*)\s*=/g;
    let match;
    while ((match = varPattern.exec(code)) !== null) {
      const varName = match[1];
      if (!code.includes(`var ${varName}`) && 
          !code.includes(`let ${varName}`) && 
          !code.includes(`const ${varName}`)) {
        issues.push(this.createIssue(
          `变量 '${varName}' 可能未声明`,
          position,
          'warning'
        ));
      }
    }

    // 4. 检查console.log（在生产环境中不应该有）
    if (code.includes('console.log')) {
      issues.push(this.createIssue(
        '代码中包含console.log，建议在生产环境中移除',
        position,
        'warning',
        {
          type: 'remove',
          pattern: /console\.log\([^)]*\);?\s*/g
        }
      ));
    }

    // 5. 检查eval的使用
    if (code.includes('eval(')) {
      issues.push(this.createIssue(
        '避免使用eval()，这可能导致安全问题',
        position,
        'error'
      ));
    }

    return issues;
  }

  formatSyntaxError(errorMessage) {
    // 格式化错误消息，使其更易读
    return errorMessage
      .replace(/Unexpected token/g, '意外的标记')
      .replace(/Unexpected end of input/g, '意外的输入结束')
      .replace(/Missing semicolon/g, '缺少分号')
      .replace(/Unterminated string constant/g, '未终止的字符串常量');
  }

  getDescription() {
    return '检查JavaScript代码语法和代码质量';
  }

  getCategory() {
    return 'javascript';
  }
}

module.exports = JavaScriptSyntaxRule;