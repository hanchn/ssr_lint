/**
 * 基础规则类
 * 所有规则都应该继承这个基类
 */

class BaseRule {
  constructor(config = {}) {
    this.config = config;
    this.severity = config.severity || 'error';
    this.enabled = config.enabled !== false;
  }

  /**
   * 检查AST节点
   * @param {ASTNode} node - AST节点
   * @param {Object} context - 上下文信息
   * @returns {Array} 问题列表
   */
  check(node, context = {}) {
    if (!this.enabled) {
      return [];
    }
    
    return this.validate(node, context);
  }

  /**
   * 具体的验证逻辑，子类需要实现
   * @param {ASTNode} node - AST节点
   * @param {Object} context - 上下文信息
   * @returns {Array} 问题列表
   */
  validate(node, context) {
    throw new Error('子类必须实现validate方法');
  }

  /**
   * 创建问题对象
   * @param {string} message - 错误消息
   * @param {Position} position - 位置信息
   * @param {string} severity - 严重程度
   * @param {Object} fix - 修复建议
   * @returns {Object} 问题对象
   */
  createIssue(message, position, severity = null, fix = null) {
    return {
      rule: this.constructor.name,
      message,
      position,
      severity: severity || this.severity,
      fix
    };
  }

  /**
   * 获取规则名称
   * @returns {string} 规则名称
   */
  getName() {
    return this.constructor.name.replace('Rule', '').toLowerCase();
  }

  /**
   * 获取规则描述
   * @returns {string} 规则描述
   */
  getDescription() {
    return '基础规则';
  }

  /**
   * 获取规则类别
   * @returns {string} 规则类别
   */
  getCategory() {
    return 'general';
  }
}

module.exports = BaseRule;