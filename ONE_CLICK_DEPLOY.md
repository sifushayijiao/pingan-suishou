# 🗡️ 陈平安一键部署方案

> 目标：新 Windows 电脑 → 双击 run.exe → 一切就绪，打开就是你的陈平安

---

## 方案对比

| 方案 | 包大小 | 部署时间 | 新电脑需预装 | 难度 |
|---|---|---|---|---|
| **A. 精简包** (~100MB) | 小，可发网盘 | 5-10分钟 | Node.js | ⭐ 简单 |
| **B. 全量包** (~1GB) | 大，可放网盘 | 3分钟 | 无（全内置） | ⭐ 中等 |
| **C. 安装器** (~300MB 安装包) | 中等 | 5分钟 | 无（自动装） | ⭐⭐ 推荐 |

---

## 推荐方案 C：安装器

打包成一个 **setup.exe**，双击后自动：

```
setup.exe
├── 检测系统（Windows版本、显卡、网络）
├── 安装 Node.js（嵌入式 MSI，静默装）
├── 安装 Python 3.12（嵌入式安装器）
├── 安装 OpenClaw + 已配置的插件
├── 克隆 ComfyUI（git clone + pip install -r）
├── 复制你的：
│   ├── 配置文件（openclaw.json、.claude.json）
│   ├── 记忆文件（MEMORY.md、IDENTITY.md 等）
│   ├── 技能文件
│   ├── 自定义 UI 页面
│   └── ComfyUI workflows
├── 注册系统服务（开机自启）
└── 打开浏览器 → 看到陈平安随行页面 ✅
```

### 做这个需要的东西

| 组件 | 来源 | 大小 |
|---|---|---|
| **Node.js MSI** | 从 [nodejs.org](https://nodejs.org/dist/) 下载嵌入 | ~80MB |
| **Python 3.12.10 安装器** | 从 python.org 下载嵌入 | ~25MB |
| **OpenClaw 精简包** | `npm pack openclaw` 可离线安装 | ~5MB |
| **你的配置+记忆+UI** | 工作区里直接打包 | ~2MB |
| **ComfyUI** | 新电脑上 `git clone` + `pip install -r requirements.txt` | 在线下载 |

### 关键设计：分步执行，断点续传

```
Step 1/7 — 检测环境        ⏱ 5s    → 检查已装了啥
Step 2/7 — 安装 Node.js    ⏱ 30s   → 如果已装跳过
Step 3/7 — 安装 Python     ⏱ 2min  → 如果已装跳过
Step 4/7 — 安装 OpenClaw   ⏱ 1min  → npx openclaw@latest init
Step 5/7 — 恢复配置+记忆   ⏱ 5s    → 解压你的配置
Step 6/7 — 安装 ComfyUI    ⏱ 5min  → git clone + pip 装依赖
Step 7/7 — 启动服务+浏览器 ⏱ 3s    → 开页面，完事
```

每一步完成后写一个 flag 文件，下次运行跳过已完成步骤。

---

## 实现方式

有两条路：

### 路线 1：PowerShell 脚本打包成 EXE（推荐，我就能写）

```
陈平安一键部署.exe
├── setup.ps1        ← 脚本逻辑（全写在这里）
├── ie4u.exe / ps2exe  ← 把 ps1 打包成 exe
├── bundle/
│   ├── node.msi     ← Node.js 安装包
│   ├── python.exe   ← Python 安装器  
│   ├── oc_config.zip ← 你的配置+记忆+UI+skills
│   └── workflows.zip ← ComfyUI 工作流
```

**你会得到什么：**
- 一个 `setup.exe`，放到新电脑双击
- 黑窗口跑进度条
- 跑完自动打开 http://127.0.0.1:8899/

### 路线 2：用 NSIS / Inno Setup 做传统安装包

更专业，有 GUI 进度条、开始菜单、桌面图标。但工具得另外装。

---

## 包装大小估算

```
Node.js MSI             80 MB
Python 3.12 安装器       25 MB
OpenClaw 离线包           5 MB
你的配置+记忆+UI+skills   2 MB
ComfyUI 工作流           10 KB
setup.exe 外壳            1 MB
━━━━━━━━━━━━━━━━━━━━━━━━━━━
总计                   ~113 MB
```

ComfyUI 本体不在包内，到新电脑在线 git clone（~3 分钟），模型也不包（到新电脑重新下，或者从 U 盘拷）。

**如果打包为 ZIP：**

```
陈平安一键部署v1.zip → ~105MB
→ 放网盘/微信文件/百度网盘都轻松
```

---

## 需要你准备的东西

1. **许可证确认：** Node.js 和 Python 都有开源许可证，可以重新分发
2. **DeepSeek API Key：** 配置里会抹掉，到新电脑第一次运行时弹出输入框让你填
3. **梯子信息（可选）：** 如果在 `config` 里有代理设置（127.0.0.1:7890），也会一并保留

---

## 我的下一步行动

等你点头，我就开始写：
1. 提取你的配置、记忆、UI、skills 打成 `oc_config.zip`
2. 写 `setup.ps1` 完整脚本
3. 嵌 Node.js + Python 安装程序
4. 打包成 exe
5. 给你一个下载链接/文件

要不要开始干？🗡️
