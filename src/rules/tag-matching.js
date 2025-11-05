/**
 * 标签匹配规则
 * 检查HTML标签是否正确匹配和闭合
 */

const BaseRule = require('./base');
const { NODE_TYPES } = require('../core/parser');

class TagMatchingRule extends BaseRule {
  constructor(config = {}) {
    super(config);
  }

  validate(node, context) {
    const issues = [];
    
    if (node.type === NODE_TYPES.HTML_ELEMENT) {
      issues.push(...this.checkHTMLElement(node, context));
    }

    // 递归检查子节点
    if (node.children) {
      for (const child of node.children) {
        issues.push(...this.validate(child, context));
      }
    }

    return issues;
  }

  checkHTMLElement(node, context) {
    const issues = [];
    const tagName = node.attributes.tagName;
    
    // 自闭合标签列表
    const selfClosingTags = [
      'img', 'br', 'hr', 'input', 'meta', 'link', 'area', 
      'base', 'col', 'embed', 'source', 'track', 'wbr'
    ];

    // 检查自闭合标签
    if (selfClosingTags.includes(tagName.toLowerCase())) {
      if (!node.attributes.selfClosing && !node.attributes.openTag.endsWith('/>')) {
        issues.push(this.createIssue(
          `标签 <${tagName}> 应该是自闭合的`,
          node.position,
          'warning',
          {
            type: 'replace',
            range: node.position,
            text: node.attributes.openTag.replace('>', ' />')
          }
        ));
      }
      return issues;
    }

    // 检查普通标签是否有对应的结束标签
    if (!node.attributes.closeTag && !node.attributes.selfClosing) {
      issues.push(this.createIssue(
        `标签 <${tagName}> 没有对应的结束标签`,
        node.position,
        'error',
        {
          type: 'insert',
          position: 'after',
          text: `</${tagName}>`
        }
      ));
    }

    // 检查标签名是否匹配
    if (node.attributes.closeTag) {
      const closeTagMatch = node.attributes.closeTag.match(/<\/(\w+)>/);
      const closeTagName = closeTagMatch ? closeTagMatch[1] : '';
      
      if (closeTagName.toLowerCase() !== tagName.toLowerCase()) {
        issues.push(this.createIssue(
          `标签不匹配: 开始标签是 <${tagName}>，结束标签是 </${closeTagName}>`,
          node.position,
          'error',
          {
            type: 'replace',
            text: `</${tagName}>`
          }
        ));
      }
    }

    return issues;
  }

  getDescription() {
    return '检查HTML标签是否正确匹配和闭合';
  }

  getCategory() {
    return 'syntax';
  }
}

module.exports = TagMatchingRule;