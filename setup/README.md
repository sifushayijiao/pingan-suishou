# 新电脑一键部署指南

> 目标：新电脑上 5 分钟内恢复「平安·随行」全套环境

## 步骤

### 1. 安装 Node.js

从 https://nodejs.org 下载 LTS 版本（v18+），安装时勾选「Add to PATH」。

验证：
```bash
node --version
npm --version
```

### 2. 安装 OpenClaw

```bash
npm install -g openclaw
```

### 3. 克隆项目

```bash
git clone https://github.com/sifushayijiao/pingan-suishou.git
cd pingan-suishou
```

### 4. 配置 OpenClaw

```bash
# 复制配置模板
copy setup\openclaw.example.json %USERPROFILE%\.openclaw\openclaw.json
```

然后编辑 `C:\Users\<你的用户名>\.openclaw\openclaw.json`：

- 把 `YOUR_PASSWORD_HERE` 改成你的登录密码
- 把 `YOUR_DEEPSEEK_API_KEY` 改为从 DeepSeek 官网申请的真实 API Key

### 5. 安装技能（可选）

```bash
# 从技能市场安装常用技能
openclaw skills install xxx --force
```

### 6. 启动页面

```bash
node server.js
```

浏览器访问 http://127.0.0.1:8899

### 7. 启动 OpenClaw 主服务（另一终端）

```bash
openclaw gateway
```

## 自定义

### 添加更多模型

编辑 `js/panels.js`，在 `window.MODELS` 数组中添加条目即可。

### 切换主题

页面右下角设置按钮 → 主题选择（浅色/深色/微信绿）。

### 发现面板 API Key

页面发现功能需要 TMDB API。如需接入，到 https://www.themoviedb.org 注册账号申请 API Key，
然后在 `server.js` 中替换 `TMDB_API_KEY`。
