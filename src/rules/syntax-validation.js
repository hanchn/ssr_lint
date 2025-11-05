/**
 * 语法验证规则
 * 检查EJS和Liquid模板语法是否正确
 */

const BaseRule = require('./base');
const { NODE_TYPES } = require('../core/parser');

class SyntaxValidationRule extends BaseRule {
  constructor(config = {}) {
    super(config);
  }

  validate(node, context) {
    const issues = [];
    
    switch (node.type) {
      case NODE_TYPES.EJS_EXPRESSION:
      case NODE_TYPES.EJS_SCRIPTLET:
        issues.push(...this.checkEJSSyntax(node, context));
        break;
      
      case NODE_TYPES.LIQUID_OUTPUT:
      case NODE_TYPES.LIQUID_TAG:
        issues.push(...this.checkLiquidSyntax(node, context));
        break;
      
      case NODE_TYPES.HTML_ELEMENT:
        issues.push(...this.checkHTMLSyntax(node, context));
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

  checkEJSSyntax(node, context) {
    const issues = [];
    const code = node.value;

    if (!code || code.trim() === '') {
      issues.push(this.createIssue(
        'EJS标签内容为空',
        node.position,
        'warning'
      ));
      return issues;
    }

    // 检查基本的JavaScript语法错误
    issues.push(...this.checkJavaScriptSyntax(code, node.position, 'EJS'));

    return issues;
  }

  checkLiquidSyntax(node, context) {
    const issues = [];
    const code = node.value;

    if (!code || code.trim() === '') {
      issues.push(this.createIssue(
        'Liquid标签内容为空',
        node.position,
        'warning'
      ));
      return issues;
    }

    // 检查Liquid语法
    if (node.type === NODE_TYPES.LIQUID_TAG) {
      issues.push(...this.checkLiquidTagSyntax(code, node.position));
    } else {
      issues.push(...this.checkLiquidOutputSyntax(code, node.position));
    }

    return issues;
  }

  checkHTMLSyntax(node, context) {
    const issues = [];
    const attributes = node.attributes.attributes;

    // 检查必需的属性
    if (node.attributes.tagName === 'img' && !attributes.alt) {
      issues.push(this.createIssue(
        'img标签缺少alt属性',
        node.position,
        'warning',
        {
          type: 'insert',
          text: ' alt=""'
        }
      ));
    }

    // 检查属性值的引号
    for (const [attrName, attrValue] of Object.entries(attributes)) {
      if (typeof attrValue === 'string' && attrValue.includes(' ') && 
          !node.attributes.openTag.includes(`${attrName}="${attrValue}"`)) {
        issues.push(this.createIssue(
          `属性 ${attrName} 的值包含空格但没有用引号包围`,
          node.position,
          'error'
        ));
      }
    }

    return issues;
  }

  checkJavaScriptSyntax(code, position, context) {
    const issues = [];

    try {
      // 简单的语法检查
      // 检查括号匹配
      const brackets = { '(': ')', '[': ']', '{': '}' };
      const stack = [];
      
      for (let i = 0; i < code.length; i++) {
        const char = code[i];
        if (brackets[char]) {
          stack.push(char);
        } else if (Object.values(brackets).includes(char)) {
          const last = stack.pop();
          if (!last || brackets[last] !== char) {
            issues.push(this.createIssue(
              `${context}代码中括号不匹配`,
              position,
              'error'
            ));
            break;
          }
        }
      }

      if (stack.length > 0) {
        issues.push(this.createIssue(
          `${context}代码中有未闭合的括号`,
          position,
          'error'
        ));
      }

      // 检查常见的语法错误
      if (code.includes('==') && !code.includes('===')) {
        issues.push(this.createIssue(
          '建议使用 === 而不是 ==',
          position,
          'warning',
          {
            type: 'replace',
            text: code.replace(/==/g, '===')
          }
        ));
      }

    } catch (error) {
      issues.push(this.createIssue(
        `${context}代码语法错误: ${error.message}`,
        position,
        'error'
      ));
    }

    return issues;
  }

  checkLiquidTagSyntax(code, position) {
    const issues = [];
    const trimmedCode = code.trim();

    // 检查常见的Liquid标签
    const liquidTags = [
      'if', 'unless', 'case', 'for', 'tablerow', 'capture', 'assign',
      'include', 'render', 'layout', 'comment', 'raw', 'liquid'
    ];

    const tagMatch = trimmedCode.match(/^(\w+)/);
    if (tagMatch) {
      const tagName = tagMatch[1];
      
      // 检查是否是已知的Liquid标签
      if (!liquidTags.includes(tagName) && !tagName.startsWith('end')) {
        issues.push(this.createIssue(
          `未知的Liquid标签: ${tagName}`,
          position,
          'warning'
        ));
      }

      // 检查结束标签
      if (tagName.startsWith('end')) {
        const baseTag = tagName.substring(3);
        if (!liquidTags.includes(baseTag)) {
          issues.push(this.createIssue(
            `未知的Liquid结束标签: ${tagName}`,
            position,
            'warning'
          ));
        }
      }
    }

    return issues;
  }

  checkLiquidOutputSyntax(code, position) {
    const issues = [];
    
    // 检查Liquid输出语法
    if (code.trim() === '') {
      issues.push(this.createIssue(
        'Liquid输出标签内容为空',
        position,
        'warning'
      ));
    }

    return issues;
  }

  getDescription() {
    return '检查EJS和Liquid模板语法是否正确';
  }

  getCategory() {
    return 'syntax';
  }
}

module.exports = SyntaxValidationRule;