/**
 * EJS和Liquid模板语法分析器
 * 将token流解析为抽象语法树(AST)
 */

const { TOKEN_TYPES } = require('./tokenizer');

class ASTNode {
  constructor(type, value = null, children = [], position = null, attributes = {}) {
    this.type = type;
    this.value = value;
    this.children = children;
    this.position = position;
    this.attributes = attributes;
  }
}

// AST节点类型
const NODE_TYPES = {
  DOCUMENT: 'DOCUMENT',
  HTML_ELEMENT: 'HTML_ELEMENT',
  HTML_TEXT: 'HTML_TEXT',
  EJS_EXPRESSION: 'EJS_EXPRESSION',
  EJS_SCRIPTLET: 'EJS_SCRIPTLET',
  EJS_COMMENT: 'EJS_COMMENT',
  LIQUID_OUTPUT: 'LIQUID_OUTPUT',
  LIQUID_TAG: 'LIQUID_TAG',
  LIQUID_COMMENT: 'LIQUID_COMMENT',
  JS_CODE: 'JS_CODE',
  TEXT: 'TEXT'
};

class TemplateParser {
  constructor() {
    this.tokens = [];
    this.position = 0;
    this.errors = [];
  }

  parse(tokenizeResult) {
    this.tokens = tokenizeResult.tokens;
    this.position = 0;
    this.errors = [...tokenizeResult.errors];

    const document = new ASTNode(NODE_TYPES.DOCUMENT, null, []);
    
    while (!this.isAtEnd()) {
      const node = this.parseNode();
      if (node) {
        document.children.push(node);
      }
    }

    return {
      ast: document,
      errors: this.errors
    };
  }

  parseNode() {
    const token = this.currentToken();
    
    if (!token) return null;

    switch (token.type) {
      case TOKEN_TYPES.HTML_OPEN_TAG:
        return this.parseHTMLElement();
      
      case TOKEN_TYPES.HTML_SELF_CLOSE_TAG:
        return this.parseHTMLSelfClosingElement();
      
      case TOKEN_TYPES.EJS_OUTPUT_OPEN:
      case TOKEN_TYPES.EJS_RAW_OUTPUT_OPEN:
        return this.parseEJSExpression();
      
      case TOKEN_TYPES.EJS_OPEN:
        return this.parseEJSScriptlet();
      
      case TOKEN_TYPES.EJS_COMMENT_OPEN:
        return this.parseEJSComment();
      
      case TOKEN_TYPES.LIQUID_OPEN:
        return this.parseLiquidOutput();
      
      case TOKEN_TYPES.LIQUID_TAG_OPEN:
        return this.parseLiquidTag();
      
      case TOKEN_TYPES.TEXT:
      case TOKEN_TYPES.HTML_TEXT:
        return this.parseText();
      
      case TOKEN_TYPES.WHITESPACE:
      case TOKEN_TYPES.NEWLINE:
        this.advance();
        return null;
      
      default:
        this.advance();
        return null;
    }
  }

  parseHTMLElement() {
    const openToken = this.currentToken();
    this.advance();

    // 解析标签名
    const tagMatch = openToken.value.match(/<(\w+)/);
    const tagName = tagMatch ? tagMatch[1] : '';
    
    // 解析属性
    const attributes = this.parseHTMLAttributes(openToken.value);
    
    const element = new ASTNode(
      NODE_TYPES.HTML_ELEMENT,
      tagName,
      [],
      openToken.position,
      { 
        tagName,
        attributes,
        openTag: openToken.value,
        selfClosing: false
      }
    );

    // 自闭合标签列表
    const selfClosingTags = ['img', 'br', 'hr', 'input', 'meta', 'link', 'area', 'base', 'col', 'embed', 'source', 'track', 'wbr'];
    
    if (selfClosingTags.includes(tagName.toLowerCase())) {
      return element;
    }

    // 解析子节点直到找到对应的结束标签
    while (!this.isAtEnd()) {
      const token = this.currentToken();
      
      if (token.type === TOKEN_TYPES.HTML_CLOSE_TAG) {
        const closeTagMatch = token.value.match(/<\/(\w+)>/);
        const closeTagName = closeTagMatch ? closeTagMatch[1] : '';
        
        if (closeTagName.toLowerCase() === tagName.toLowerCase()) {
          element.attributes.closeTag = token.value;
          this.advance();
          break;
        } else {
          // 标签不匹配错误
          this.addError(`标签不匹配: 期望 </${tagName}>，但找到 ${token.value}`, token.position);
          this.advance();
        }
      } else {
        const child = this.parseNode();
        if (child) {
          element.children.push(child);
        }
      }
    }

    // 检查是否有未闭合的标签
    if (!element.attributes.closeTag) {
      this.addError(`未闭合的标签: <${tagName}>`, openToken.position);
    }

    return element;
  }

  parseHTMLSelfClosingElement() {
    const token = this.currentToken();
    this.advance();

    const tagMatch = token.value.match(/<(\w+)/);
    const tagName = tagMatch ? tagMatch[1] : '';
    const attributes = this.parseHTMLAttributes(token.value);

    return new ASTNode(
      NODE_TYPES.HTML_ELEMENT,
      tagName,
      [],
      token.position,
      {
        tagName,
        attributes,
        openTag: token.value,
        selfClosing: true
      }
    );
  }

  parseHTMLAttributes(tagString) {
    const attributes = {};
    const attrRegex = /(\w+)(?:=["']([^"']*)["'])?/g;
    let match;

    while ((match = attrRegex.exec(tagString)) !== null) {
      const [, name, value] = match;
      attributes[name] = value || true;
    }

    return attributes;
  }

  parseEJSExpression() {
    const openToken = this.currentToken();
    this.advance();

    let code = '';
    const codeTokens = [];

    // 收集JavaScript代码
    while (!this.isAtEnd() && this.currentToken().type !== TOKEN_TYPES.EJS_CLOSE) {
      const token = this.currentToken();
      if (token.type === TOKEN_TYPES.JS_CODE) {
        code += token.value;
        codeTokens.push(token);
      }
      this.advance();
    }

    // 检查结束标签
    if (this.currentToken() && this.currentToken().type === TOKEN_TYPES.EJS_CLOSE) {
      this.advance();
    } else {
      this.addError('EJS表达式未正确闭合', openToken.position);
    }

    return new ASTNode(
      NODE_TYPES.EJS_EXPRESSION,
      code.trim(),
      [],
      openToken.position,
      {
        raw: openToken.type === TOKEN_TYPES.EJS_RAW_OUTPUT_OPEN,
        codeTokens
      }
    );
  }

  parseEJSScriptlet() {
    const openToken = this.currentToken();
    this.advance();

    let code = '';
    const codeTokens = [];

    // 收集JavaScript代码
    while (!this.isAtEnd() && this.currentToken().type !== TOKEN_TYPES.EJS_CLOSE) {
      const token = this.currentToken();
      if (token.type === TOKEN_TYPES.JS_CODE) {
        code += token.value;
        codeTokens.push(token);
      }
      this.advance();
    }

    // 检查结束标签
    if (this.currentToken() && this.currentToken().type === TOKEN_TYPES.EJS_CLOSE) {
      this.advance();
    } else {
      this.addError('EJS脚本块未正确闭合', openToken.position);
    }

    return new ASTNode(
      NODE_TYPES.EJS_SCRIPTLET,
      code.trim(),
      [],
      openToken.position,
      { codeTokens }
    );
  }

  parseEJSComment() {
    const openToken = this.currentToken();
    this.advance();

    let comment = '';

    // 收集注释内容
    while (!this.isAtEnd() && this.currentToken().type !== TOKEN_TYPES.EJS_CLOSE) {
      const token = this.currentToken();
      comment += token.value;
      this.advance();
    }

    // 检查结束标签
    if (this.currentToken() && this.currentToken().type === TOKEN_TYPES.EJS_CLOSE) {
      this.advance();
    } else {
      this.addError('EJS注释未正确闭合', openToken.position);
    }

    return new ASTNode(
      NODE_TYPES.EJS_COMMENT,
      comment.trim(),
      [],
      openToken.position
    );
  }

  parseLiquidOutput() {
    const openToken = this.currentToken();
    this.advance();

    let code = '';
    const codeTokens = [];

    // 收集Liquid代码
    while (!this.isAtEnd() && this.currentToken().type !== TOKEN_TYPES.LIQUID_CLOSE) {
      const token = this.currentToken();
      if (token.type === TOKEN_TYPES.JS_CODE) {
        code += token.value;
        codeTokens.push(token);
      }
      this.advance();
    }

    // 检查结束标签
    if (this.currentToken() && this.currentToken().type === TOKEN_TYPES.LIQUID_CLOSE) {
      this.advance();
    } else {
      this.addError('Liquid输出标签未正确闭合', openToken.position);
    }

    return new ASTNode(
      NODE_TYPES.LIQUID_OUTPUT,
      code.trim(),
      [],
      openToken.position,
      { codeTokens }
    );
  }

  parseLiquidTag() {
    const openToken = this.currentToken();
    this.advance();

    let code = '';
    const codeTokens = [];

    // 收集Liquid标签代码
    while (!this.isAtEnd() && this.currentToken().type !== TOKEN_TYPES.LIQUID_TAG_CLOSE) {
      const token = this.currentToken();
      if (token.type === TOKEN_TYPES.JS_CODE) {
        code += token.value;
        codeTokens.push(token);
      }
      this.advance();
    }

    // 检查结束标签
    if (this.currentToken() && this.currentToken().type === TOKEN_TYPES.LIQUID_TAG_CLOSE) {
      this.advance();
    } else {
      this.addError('Liquid标签未正确闭合', openToken.position);
    }

    // 解析标签类型
    const tagMatch = code.trim().match(/^(\w+)/);
    const tagType = tagMatch ? tagMatch[1] : '';

    return new ASTNode(
      NODE_TYPES.LIQUID_TAG,
      code.trim(),
      [],
      openToken.position,
      { 
        tagType,
        codeTokens
      }
    );
  }

  parseText() {
    const token = this.currentToken();
    this.advance();

    return new ASTNode(
      NODE_TYPES.TEXT,
      token.value,
      [],
      token.position
    );
  }

  // 辅助方法
  currentToken() {
    return this.tokens[this.position];
  }

  advance() {
    if (!this.isAtEnd()) {
      this.position++;
    }
  }

  isAtEnd() {
    return this.position >= this.tokens.length || 
           (this.currentToken() && this.currentToken().type === TOKEN_TYPES.EOF);
  }

  addError(message, position) {
    this.errors.push({
      message,
      position,
      type: 'syntax'
    });
  }
}

module.exports = {
  TemplateParser,
  ASTNode,
  NODE_TYPES
};