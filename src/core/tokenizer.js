/**
 * EJS和Liquid模板词法分析器
 * 支持EJS和Liquid两种模板语法的token解析
 */

class Token {
  constructor(type, value, position, raw = null) {
    this.type = type;
    this.value = value;
    this.position = position;
    this.raw = raw || value;
  }
}

class Position {
  constructor(line, column, index) {
    this.line = line;
    this.column = column;
    this.index = index;
  }
}

// Token类型定义
const TOKEN_TYPES = {
  // EJS标签
  EJS_OPEN: 'EJS_OPEN',           // <%
  EJS_CLOSE: 'EJS_CLOSE',         // %>
  EJS_OUTPUT_OPEN: 'EJS_OUTPUT_OPEN',     // <%=
  EJS_RAW_OUTPUT_OPEN: 'EJS_RAW_OUTPUT_OPEN', // <%-
  EJS_COMMENT_OPEN: 'EJS_COMMENT_OPEN',   // <%#
  EJS_LITERAL_OPEN: 'EJS_LITERAL_OPEN',   // <%%
  
  // Liquid标签
  LIQUID_OPEN: 'LIQUID_OPEN',         // {{
  LIQUID_CLOSE: 'LIQUID_CLOSE',       // }}
  LIQUID_TAG_OPEN: 'LIQUID_TAG_OPEN', // {%
  LIQUID_TAG_CLOSE: 'LIQUID_TAG_CLOSE', // %}
  LIQUID_COMMENT_OPEN: 'LIQUID_COMMENT_OPEN', // {%- comment -%}
  
  // HTML标签
  HTML_OPEN_TAG: 'HTML_OPEN_TAG',     // <div>
  HTML_CLOSE_TAG: 'HTML_CLOSE_TAG',   // </div>
  HTML_SELF_CLOSE_TAG: 'HTML_SELF_CLOSE_TAG', // <img />
  HTML_ATTRIBUTE: 'HTML_ATTRIBUTE',   // class="test"
  HTML_TEXT: 'HTML_TEXT',             // 普通文本
  
  // JavaScript代码
  JS_CODE: 'JS_CODE',                 // JavaScript代码块
  
  // 通用
  TEXT: 'TEXT',                       // 纯文本
  WHITESPACE: 'WHITESPACE',           // 空白字符
  NEWLINE: 'NEWLINE',                 // 换行符
  EOF: 'EOF'                          // 文件结束
};

class TemplateTokenizer {
  constructor() {
    this.input = '';
    this.position = 0;
    this.line = 1;
    this.column = 1;
    this.tokens = [];
  }

  tokenize(input) {
    this.input = input;
    this.position = 0;
    this.line = 1;
    this.column = 1;
    this.tokens = [];

    while (this.position < this.input.length) {
      this.scanNext();
    }

    this.addToken(TOKEN_TYPES.EOF, '');
    return {
      tokens: this.tokens,
      errors: []
    };
  }

  scanNext() {
    const char = this.currentChar();
    
    // 检查EJS标签
    if (char === '<' && this.peek() === '%') {
      this.scanEJSTag();
    }
    // 检查Liquid标签
    else if (char === '{') {
      if (this.peek() === '{') {
        this.scanLiquidOutput();
      } else if (this.peek() === '%') {
        this.scanLiquidTag();
      } else {
        this.scanText();
      }
    }
    // 检查HTML标签
    else if (char === '<' && this.isLetter(this.peek())) {
      this.scanHTMLTag();
    }
    // 检查HTML结束标签
    else if (char === '<' && this.peek() === '/') {
      this.scanHTMLCloseTag();
    }
    // 换行符
    else if (char === '\n') {
      this.scanNewline();
    }
    // 空白字符
    else if (this.isWhitespace(char)) {
      this.scanWhitespace();
    }
    // 普通文本
    else {
      this.scanText();
    }
  }

  scanEJSTag() {
    const start = this.getPosition();
    this.advance(); // <
    this.advance(); // %
    
    const nextChar = this.currentChar();
    let tokenType = TOKEN_TYPES.EJS_OPEN;
    let value = '<%';
    
    // 检查特殊EJS标签
    if (nextChar === '=') {
      tokenType = TOKEN_TYPES.EJS_OUTPUT_OPEN;
      value = '<%=';
      this.advance();
    } else if (nextChar === '-') {
      tokenType = TOKEN_TYPES.EJS_RAW_OUTPUT_OPEN;
      value = '<%-';
      this.advance();
    } else if (nextChar === '#') {
      tokenType = TOKEN_TYPES.EJS_COMMENT_OPEN;
      value = '<%#';
      this.advance();
    } else if (nextChar === '%') {
      tokenType = TOKEN_TYPES.EJS_LITERAL_OPEN;
      value = '<%%';
      this.advance();
    }
    
    this.addToken(tokenType, value, start);
    
    // 扫描EJS内容直到结束标签
    this.scanEJSContent();
  }

  scanEJSContent() {
    const start = this.getPosition();
    let content = '';
    
    while (this.position < this.input.length) {
      if (this.currentChar() === '%' && this.peek() === '>') {
        if (content.trim()) {
          this.addToken(TOKEN_TYPES.JS_CODE, content.trim(), start);
        }
        this.advance(); // %
        this.advance(); // >
        this.addToken(TOKEN_TYPES.EJS_CLOSE, '%>');
        return;
      }
      content += this.currentChar();
      this.advance();
    }
    
    // 如果到达文件末尾还没有找到结束标签
    if (content.trim()) {
      this.addToken(TOKEN_TYPES.JS_CODE, content.trim(), start);
    }
  }

  scanLiquidOutput() {
    const start = this.getPosition();
    this.advance(); // {
    this.advance(); // {
    this.addToken(TOKEN_TYPES.LIQUID_OPEN, '{{', start);
    
    // 扫描Liquid输出内容
    this.scanLiquidContent('}}', TOKEN_TYPES.LIQUID_CLOSE);
  }

  scanLiquidTag() {
    const start = this.getPosition();
    this.advance(); // {
    this.advance(); // %
    this.addToken(TOKEN_TYPES.LIQUID_TAG_OPEN, '{%', start);
    
    // 扫描Liquid标签内容
    this.scanLiquidContent('%}', TOKEN_TYPES.LIQUID_TAG_CLOSE);
  }

  scanLiquidContent(endTag, closeTokenType) {
    const start = this.getPosition();
    let content = '';
    
    while (this.position < this.input.length) {
      if (this.input.substr(this.position, endTag.length) === endTag) {
        if (content.trim()) {
          this.addToken(TOKEN_TYPES.JS_CODE, content.trim(), start);
        }
        for (let i = 0; i < endTag.length; i++) {
          this.advance();
        }
        this.addToken(closeTokenType, endTag);
        return;
      }
      content += this.currentChar();
      this.advance();
    }
    
    // 如果到达文件末尾还没有找到结束标签
    if (content.trim()) {
      this.addToken(TOKEN_TYPES.JS_CODE, content.trim(), start);
    }
  }

  scanHTMLTag() {
    const start = this.getPosition();
    let tagContent = '';
    
    this.advance(); // <
    tagContent += '<';
    
    // 扫描标签名和属性
    while (this.position < this.input.length && this.currentChar() !== '>') {
      tagContent += this.currentChar();
      this.advance();
    }
    
    if (this.currentChar() === '>') {
      tagContent += '>';
      this.advance();
    }
    
    // 判断是否为自闭合标签
    if (tagContent.endsWith('/>')) {
      this.addToken(TOKEN_TYPES.HTML_SELF_CLOSE_TAG, tagContent, start);
    } else {
      this.addToken(TOKEN_TYPES.HTML_OPEN_TAG, tagContent, start);
    }
  }

  scanHTMLCloseTag() {
    const start = this.getPosition();
    let tagContent = '';
    
    this.advance(); // <
    this.advance(); // /
    tagContent += '</';
    
    // 扫描标签名
    while (this.position < this.input.length && this.currentChar() !== '>') {
      tagContent += this.currentChar();
      this.advance();
    }
    
    if (this.currentChar() === '>') {
      tagContent += '>';
      this.advance();
    }
    
    this.addToken(TOKEN_TYPES.HTML_CLOSE_TAG, tagContent, start);
  }

  scanText() {
    const start = this.getPosition();
    let text = '';
    
    while (this.position < this.input.length) {
      const char = this.currentChar();
      
      // 遇到模板标签或HTML标签时停止
      if (char === '<' || char === '{' || char === '\n' || this.isWhitespace(char)) {
        break;
      }
      
      text += char;
      this.advance();
    }
    
    if (text) {
      this.addToken(TOKEN_TYPES.TEXT, text, start);
    }
  }

  scanWhitespace() {
    const start = this.getPosition();
    let whitespace = '';
    
    while (this.position < this.input.length && this.isWhitespace(this.currentChar()) && this.currentChar() !== '\n') {
      whitespace += this.currentChar();
      this.advance();
    }
    
    this.addToken(TOKEN_TYPES.WHITESPACE, whitespace, start);
  }

  scanNewline() {
    const start = this.getPosition();
    this.advance();
    this.addToken(TOKEN_TYPES.NEWLINE, '\n', start);
    this.line++;
    this.column = 1;
  }

  // 辅助方法
  currentChar() {
    return this.input[this.position] || '';
  }

  peek(offset = 1) {
    return this.input[this.position + offset] || '';
  }

  advance() {
    if (this.position < this.input.length) {
      this.position++;
      this.column++;
    }
  }

  getPosition() {
    return new Position(this.line, this.column, this.position);
  }

  addToken(type, value, position = null) {
    const pos = position || this.getPosition();
    this.tokens.push(new Token(type, value, pos));
  }

  isWhitespace(char) {
    return /\s/.test(char) && char !== '\n';
  }

  isLetter(char) {
    return /[a-zA-Z]/.test(char);
  }
}

module.exports = {
  TemplateTokenizer,
  Token,
  Position,
  TOKEN_TYPES
};