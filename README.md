
# Cupshe 模板语法检查器

一个专门为 Cupshe 项目设计的 EJS 和 Liquid 模板文件语法检查工具，支持自动修复功能。

## 输出示例

### EJS 文件检查
```
views/user.ejs

  12:1  error    EJS标签不匹配  ejs-tag-matching
    12 | <% if (user) %
       ^

  15:5  warning  EJS表达式中不建议使用console.log  no-console
    15 |     <% console.log(user) %>
       ^

  18:1  warning  EJS include路径建议使用相对路径  ejs-include-path
    18 | <%- include('header') %>
       ^
```

### Liquid 文件检查
```
views/product.liquid

  8:1   error    未闭合的Liquid标签: {% if %}  liquid-tag-matching
    8  | {% if product.available %}
       ^

  12:15 warning  可能的Liquid过滤器拼写错误: capitaliz  liquid-filter
    12 | {{ product.name | capitaliz }}
       ^

  20:1  error    Liquid if标签缺少条件表达式  liquid-syntax
    20 | {% if %}
       ^
```

### 通用HTML检查
```
views/layout.html

  25:1  error    不完整的标签: <div  incomplete-tag
    25 | <div
       ^

  30:1  error    未闭合的标签: <script>  tag-matching
    30 | <script>
       ^

==================================================
✗ 4 个错误
⚠ 2 个警告
```

## 检查规则

### EJS 模板专用规则
| 规则名 | 描述 | 示例 | 级别 |
|--------|------|------|------|
| `ejs-tag-matching` | EJS标签不匹配 | `<% if (user) %` | Error |
| `ejs-include-path` | include路径建议 | `<%- include('header') %>` | Warning |
| `undefined-variable` | 未定义变量 | `<%= undefined %>` | Warning |

### Liquid 模板专用规则
| 规则名 | 描述 | 示例 | 级别 |
|--------|------|------|------|
| `liquid-tag-matching` | Liquid标签不匹配 | `{% if user %}` 缺少 `{% endif %}` | Error |
| `liquid-syntax` | Liquid语法错误 | `{% if %}` 缺少条件 | Error |
| `liquid-filter` | 过滤器拼写检查 | `{{ name \| capitaliz }}` | Warning |

### 通用HTML规则
| 规则名 | 描述 | 示例 | 级别 |
|--------|------|------|------|
| `incomplete-tag` | 不完整的标签 | `<div` | Error |
| `tag-matching` | HTML标签匹配错误 | `<div></span>` | Error |
| `dom-outside-body` | DOM标签在body外部 | `</body>` 后的 `<div>` | Error |
| `content-outside-html` | 内容在html外部 | `</html>` 后的内容 | Error |
| `img-alt` | img标签缺少alt属性 | `<img src="...">` | Warning |

## 安装使用

### 全局安装（推荐）
```bash
# 从npm安装
npm install -g cupshe-lint

# 或者本地开发安装
npm link
```

### 基本使用
```bash
# 自动检查项目中的所有views目录
cupshe-lint

# 检查并自动修复
cupshe-lint --fix

# 检查指定文件或目录
cupshe-lint views/specific-file.ejs
cupshe-lint templates/

# 使用完整命令
cupshe-lint lint views/ --format json
```

### 项目集成
在项目的 `package.json` 中添加脚本：
```json
{
  "scripts": {
    "lint:templates": "cupshe-lint",
    "lint:templates:fix": "cupshe-lint --fix"
  }
}
```

### 智能目录查找
工具会自动在项目中查找以下目录：
- `views/` - 常见的视图目录
- `templates/` - 模板目录
- 支持嵌套查找（最多3层深度）
- 自动跳过 `node_modules` 和隐藏目录

## 命令行选项
```bash
cupshe-lint [files...] [options]

选项：
  --fix                    自动修复可修复的问题
  --ext <extensions>       文件扩展名 (默认: .ejs,.liquid,.html)
  -f, --format <format>    输出格式 (text|json) (默认: text)
  --quiet                  只显示错误，不显示警告
  -h, --help              显示帮助信息
  -V, --version           显示版本号

示例：
  cupshe-lint                           # 自动查找并检查所有views目录
  cupshe-lint views/                    # 检查指定目录
  cupshe-lint --fix                     # 检查并自动修复
  cupshe-lint --ext .ejs,.html          # 只检查特定扩展名
  cupshe-lint --format json --quiet     # JSON格式输出，只显示错误
```

## 技术架构

### 当前实现
- **简化版本**：基于正则表达式的基础语法检查
- **标签栈算法**：用于匹配HTML标签的开始和结束
- **逐行扫描**：分析每一行的语法问题
- **错误收集**：统一的错误报告格式

### 预留扩展
- **词法分析器**：完整的模板语法解析
- **语法分析器**：构建抽象语法树(AST)
- **规则引擎**：可配置的检查规则系统
- **自动修复器**：智能代码修复功能

## 依赖项

```json
{
  "commander": "^9.4.1",    // 命令行参数解析
  "chalk": "^4.1.2",       // 终端颜色输出
  "glob": "^8.1.0",        // 文件匹配
  "acorn": "^8.8.1",       // JavaScript解析器（预留）
  "acorn-walk": "^8.2.0"   // AST遍历工具（预留）
}
```

## 开发计划

### Phase 1: 基础功能 ✅
- [x] 基本的HTML标签检查
- [x] 命令行接口
- [x] 错误报告格式
- [x] 文件扫描功能

### Phase 2: 增强检查 🚧
- [ ] 完整的EJS语法解析
- [ ] Liquid模板语法支持
- [ ] JavaScript表达式验证
- [ ] 可配置规则系统

### Phase 3: 高级功能 📋
- [ ] 自动修复功能
- [ ] IDE集成支持
- [ ] 性能优化
- [ ] 测试覆盖

## 配置文件

支持通过配置文件自定义检查规则（预留功能）：

```javascript
// .ejslintrc.js
module.exports = {
  rules: {
    'tag-matching': 'error',
    'syntax-validation': 'error', 
    'javascript-syntax': 'warning',
    'no-console': 'warning',
    'img-alt': 'warning'
  },
  extends: ['recommended'],
  env: {
    browser: true,
    node: true
  }
};
```

## 发布到NPM

### 准备发布
1. **更新作者信息**：
```bash
# 修改package.json中的author字段
"author": "Your Name <your.email@example.com>"
```

2. **设置Git仓库**：
```bash
git init
git add .
git commit -m "Initial commit"```bash
git remote add origin https://github.com/yourusername/cupshe-lint.git
git push -u origin main
```

3. **登录NPM**：
```bash
npm login
```

### 发布命令
```bash
# 发布补丁版本 (1.0.0 -> 1.0.1)
npm run publish:patch

# 发布次要版本 (1.0.0 -> 1.1.0)
npm run publish:minor

# 发布主要版本 (1.0.0 -> 2.0.0)
npm run publish:major

# 或者手动发布
npm publish
```

### 安装使用已发布的包
```bash
# 全局安装
npm install -g cupshe-lint

# 在任何项目中使用
cd /path/to/your/project
cupshe-lint
```

## 贡献指南

1. Fork 项目
2. 创建功能分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 打开 Pull Request

## 许可证

MIT License

## 更新日志

### v1.0.0 (当前版本)
- ✅ 基础HTML标签检查
- ✅ 不完整标签检测
- ✅ HTML结构验证
- ✅ 命令行接口
- ✅ 错误报告系统

### 已知问题
- [ ] 复杂的EJS表达式解析
- [ ] Liquid语法的完整支持
- [ ] 自动修复功能未实现
- [ ] 性能优化待改进

---

**技术栈**: Node.js, JavaScript, 正则表达式, 命令行工具
**维护状态**: 积极开发中
**最后更新**: 2025年10月29日