/**
 * 规则引擎
 * 管理和执行所有的检查规则
 */

const BaseRule = require('./base');
const TagMatchingRule = require('./tag-matching');
const SyntaxValidationRule = require('./syntax-validation');
const JavaScriptSyntaxRule = require('./javascript-syntax');

class RuleEngine {
  constructor(config = {}) {
    this.config = config;
    this.rules = new Map();
    this.initializeRules();
  }

  initializeRules() {
    // 注册所有规则
    this.registerRule('tag-matching', TagMatchingRule);
    this.registerRule('syntax-validation', SyntaxValidationRule);
    this.registerRule('javascript-syntax', JavaScriptSyntaxRule);
  }

  registerRule(name, RuleClass) {
    const ruleConfig = this.config.rules && this.config.rules[name] ? 
      this.config.rules[name] : {};
    
    // 如果规则被禁用，跳过注册
    if (ruleConfig === 'off' || ruleConfig.enabled === false) {
      return;
    }

    // 处理规则配置
    let finalConfig = {};
    if (typeof ruleConfig === 'string') {
      finalConfig.severity = ruleConfig;
    } else if (typeof ruleConfig === 'object') {
      finalConfig = { ...ruleConfig };
    }

    const rule = new RuleClass(finalConfig);
    this.rules.set(name, rule);
  }

  checkAll(ast, context = {}) {
    const allIssues = [];
    
    for (const [ruleName, rule] of this.rules) {
      try {
        const issues = rule.check(ast, context);
        allIssues.push(...issues);
      } catch (error) {
        console.error(`规则 ${ruleName} 执行失败:`, error);
      }
    }

    return allIssues;
  }

  getRule(name) {
    return this.rules.get(name);
  }

  getAllRules() {
    return Array.from(this.rules.values());
  }

  getRuleNames() {
    return Array.from(this.rules.keys());
  }

  enableRule(name) {
    const rule = this.rules.get(name);
    if (rule) {
      rule.enabled = true;
    }
  }

  disableRule(name) {
    const rule = this.rules.get(name);
    if (rule) {
      rule.enabled = false;
    }
  }

  updateRuleConfig(name, config) {
    const rule = this.rules.get(name);
    if (rule) {
      Object.assign(rule.config, config);
    }
  }
}

module.exports = {
  RuleEngine,
  BaseRule,
  TagMatchingRule,
  SyntaxValidationRule,
  JavaScriptSyntaxRule
};