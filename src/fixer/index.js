/**
 * 自动修复器
 * 根据规则提供的修复建议自动修复代码
 */

const fs = require('fs').promises;

class AutoFixer {
  constructor() {
    this.fixTypes = {
      'replace': this.applyReplace.bind(this),
      'insert': this.applyInsert.bind(this),
      'remove': this.applyRemove.bind(this),
      'insertAfter': this.applyInsertAfter.bind(this),
      'insertBefore': this.applyInsertBefore.bind(this)
    };
  }

  /**
   * 应用修复到文件
   * @param {string} filePath - 文件路径
   * @param {Array} issues - 问题列表
   * @param {boolean} dryRun - 是否为试运行
   * @returns {Object} 修复结果
   */
  async applyFixes(filePath, issues, dryRun = false) {
    const fixableIssues = issues.filter(issue => issue.fix);
    
    if (fixableIssues.length === 0) {
      return {
        fixed: 0,
        unfixed: issues.length,
        changes: []
      };
    }

    try {
      const originalContent = await fs.readFile(filePath, 'utf8');
      let content = originalContent;
      const changes = [];

      // 按位置倒序排序，从后往前修复，避免位置偏移
      const sortedIssues = fixableIssues.sort((a, b) => {
        const posA = a.position.index || 0;
        const posB = b.position.index || 0;
        return posB - posA;
      });

      for (const issue of sortedIssues) {
        const fix = issue.fix;
        const fixType = fix.type;

        if (this.fixTypes[fixType]) {
          const result = this.fixTypes[fixType](content, fix, issue);
          if (result.success) {
            content = result.content;
            changes.push({
              rule: issue.rule,
              message: issue.message,
              position: issue.position,
              fix: fix,
              applied: true
            });
          } else {
            changes.push({
              rule: issue.rule,
              message: issue.message,
              position: issue.position,
              fix: fix,
              applied: false,
              error: result.error
            });
          }
        }
      }

      // 如果不是试运行，写入文件
      if (!dryRun && content !== originalContent) {
        await fs.writeFile(filePath, content, 'utf8');
      }

      return {
        fixed: changes.filter(c => c.applied).length,
        unfixed: issues.length - changes.filter(c => c.applied).length,
        changes: changes,
        originalContent: dryRun ? originalContent : null,
        fixedContent: dryRun ? content : null
      };

    } catch (error) {
      throw new Error(`修复文件失败: ${error.message}`);
    }
  }

  /**
   * 替换文本
   */
  applyReplace(content, fix, issue) {
    try {
      if (fix.pattern) {
        // 使用正则表达式替换
        const newContent = content.replace(fix.pattern, fix.text || '');
        return { success: true, content: newContent };
      } else if (fix.range) {
        // 使用范围替换
        const start = fix.range.start || 0;
        const end = fix.range.end || start;
        const newContent = content.slice(0, start) + fix.text + content.slice(end);
        return { success: true, content: newContent };
      } else if (fix.text && issue.position) {
        // 简单文本替换
        const lines = content.split('\n');
        const lineIndex = issue.position.line - 1;
        if (lineIndex >= 0 && lineIndex < lines.length) {
          lines[lineIndex] = fix.text;
          return { success: true, content: lines.join('\n') };
        }
      }
      
      return { success: false, error: '无法确定替换位置' };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  /**
   * 插入文本
   */
  applyInsert(content, fix, issue) {
    try {
      if (fix.position === 'after' && issue.position) {
        const lines = content.split('\n');
        const lineIndex = issue.position.line - 1;
        if (lineIndex >= 0 && lineIndex < lines.length) {
          lines[lineIndex] += fix.text;
          return { success: true, content: lines.join('\n') };
        }
      } else if (fix.position === 'before' && issue.position) {
        const lines = content.split('\n');
        const lineIndex = issue.position.line - 1;
        if (lineIndex >= 0 && lineIndex < lines.length) {
          lines[lineIndex] = fix.text + lines[lineIndex];
          return { success: true, content: lines.join('\n') };
        }
      } else if (fix.index !== undefined) {
        const newContent = content.slice(0, fix.index) + fix.text + content.slice(fix.index);
        return { success: true, content: newContent };
      }
      
      return { success: false, error: '无法确定插入位置' };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  /**
   * 移除文本
   */
  applyRemove(content, fix, issue) {
    try {
      if (fix.pattern) {
        const newContent = content.replace(fix.pattern, '');
        return { success: true, content: newContent };
      } else if (fix.range) {
        const start = fix.range.start || 0;
        const end = fix.range.end || start;
        const newContent = content.slice(0, start) + content.slice(end);
        return { success: true, content: newContent };
      }
      
      return { success: false, error: '无法确定移除范围' };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  /**
   * 在指定位置后插入
   */
  applyInsertAfter(content, fix, issue) {
    return this.applyInsert(content, { ...fix, position: 'after' }, issue);
  }

  /**
   * 在指定位置前插入
   */
  applyInsertBefore(content, fix, issue) {
    return this.applyInsert(content, { ...fix, position: 'before' }, issue);
  }

  /**
   * 检查问题是否可修复
   */
  isFixable(issue) {
    return issue.fix && this.fixTypes[issue.fix.type];
  }

  /**
   * 获取可修复的问题数量
   */
  getFixableCount(issues) {
    return issues.filter(issue => this.isFixable(issue)).length;
  }
}

module.exports = AutoFixer;