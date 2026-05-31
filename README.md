# 平安·随行 🗡️

微信风格 AI 聊天壳 + 发现面板 + 购物面板 + 模型管理

## 项目说明

完整的 OpenClaw 前端壳，带：

- 💬 **聊天** — 微信风格绿色/白色气泡，三角尾巴，圆角头像
- 🎬 **发现** — 豆瓣+TMDB+B站三来源视频发现面板
- 🛒 **购物** — 数码/日用品/服饰/食品四分类搜索面板
- 🤖 **模型** — 多provider模型管理（DeepSeek/硅基流动/Mimo/OpenAI）
- 🎨 **三套主题** — 浅色/深色/微信绿

## 启动

```bash
node server.js
```

然后浏览器访问 http://127.0.0.1:8899

## 在新电脑上一键恢复

### 前置要求

需要先装：
1. [Node.js](https://nodejs.org/) (v18+)
2. [OpenClaw](https://openclaw.ai)（npm install -g openclaw）

### 恢复步骤

```bash
# ① 克隆项目
git clone https://github.com/sifushayijiao/pingan-suishou.git
cd pingan-suishou

# ② 恢复 OpenClaw 配置
# 复制 setup/openclaw.example.json 到 C:\Users\你的用户名\.openclaw\openclaw.json
# 然后填入你的 API Key（DeepSeek 等）

# ③ 启动服务
node server.js

# ④ 浏览器访问
# http://127.0.0.1:8899
```

### 更多配置参考

- `setup/openclaw.example.json` — OpenClaw 配置文件模板
- `start.bat` — Win 一键启动脚本
- 接入更多模型来源后，在 `js/panels.js` 的 `window.MODELS` 中添加即可
