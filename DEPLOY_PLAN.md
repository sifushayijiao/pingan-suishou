# 🗡️ 陈平安随身包 — 部署方案

> 目标：一份东西，新电脑上 5 分钟跑起来

---

## 一、总体思路

把要搬迁的东西分成三层：

```
Layer 1 — 可抛弃的 ❌
  操作系统、GPU 驱动、Python/CUDA（这层每台机器得自己装，没法打）

Layer 2 — 可自动化安装 🔄
  Node.js + npx/PowerShell 一行命令搞定

Layer 3 — 必须打包带走 📦
  配置文件、记忆、技能、自定义页面、Workflows、MCP 设置
```

**我们只需要打 Layer 3 的包。** Layer 2 到了新电脑跑一个安装脚本就行。

---

## 二、打包内容

### 📦 打包 A：`陈平安随身包.zip`（~150KB 纯文本）

```
oc-portable/
├── setup.ps1                    ← 一键安装脚本（核心）
├── README.md                    ← 说明
│
├── config/                      ← 配置文件
│   ├── openclaw.json            ← OpenClaw 主配置（抹掉密码/api key）
│   └── claude.json              ← MCP 配置（抹掉 api key）
│
├── ui/                          ← 自定义聊天页面
│   ├── index.html
│   ├── server.js
│   ├── start.bat
│   ├── css/style.css
│   └── js/ (chat.js, panels.js, app.js)
│
├── memory/                      ← 你的记忆（身份、偏好、历史）
│   ├── MEMORY.md
│   ├── IDENTITY.md / USER.md / SOUL.md / AGENTS.md / TOOLS.md
│   └── daily/ (2026-05-30.md, 2026-05-31.md)
│
├── workflows/                   ← ComfyUI workflows
│   ├── oc_vid.json
│   ├── oc_img.json
│   ├── animdiff_v3_workflow.json
│   └── ...
│
└── skills/                      ← 已安装技能的元信息
    └── installs.json 的列表
```

### 📦 打包 B（可选大型包）：`陈平安模型包.zip`（~5GB，一次下载搞定）

ComfyUI 模型文件（DreamShaper 7 diffusers + SD1.5 + AnimateDiff V3）  
太大了不建议打，推荐到新电脑后从 HuggingFace 重新下一遍（有梯子很快）。

---

## 三、setup.ps1 — 一键安装脚本

到新电脑上，管理员 PowerShell 跑一行命令：

```powershell
# Step 1: 装 Node.js + OpenClaw
winget install OpenJS.NodeJS.LTS
npx openclaw@latest init

# Step 2: 安装插件
npx openclaw plugin add deepseek
npx openclaw plugin add comfy

# Step 3: 覆盖配置
Copy-Item ./config/openclaw.json ~/.openclaw/openclaw.json
Copy-Item ./config/claude.json ~/.claude.json

# Step 4: 恢复记忆
Copy-Item ./memory/*.md ~/.openclaw/workspace/
Copy-Item ./memory/daily/*.md ~/.openclaw/workspace/memory/

# Step 5: 部署自定义 UI
Copy-Item -Recurse ./ui/ ~/.openclaw/workspace/custom-ui/

# Step 6: 部署 Workflows
Copy-Item ./workflows/*.json C:/ComfyUI/workflows/   (如果 ComfyUI 在 C 盘)

# Step 7: 启动 UI
& ~/.openclaw/workspace/custom-ui/start.bat
```

---

## 四、需要你手动操作的步骤

### 在新电脑上

| 步骤 | 做什么 | 耗时 |
|---|---|---|
| 1 | 装 Windows（已有） | — |
| 2 | 装 Nvidia 驱动 + CUDA | 5 分钟 |
| 3 | 装 Python 3.12 + Git | 3 分钟 |
| 4 | 装 ComfyUI（git clone）| 2 分钟 |
| 5 | 双击跑 `setup.ps1` | 30 秒 |
| 6 | 配置 DeepSeek API Key、Gateway 密码 | 1 分钟 |
| 7 | （可选）下载模型 | 10 分钟（有梯子） |
| 8 | 双击「陈平安随行(启动器)」| 1 秒 ✅ |

### 需要自己记好带走的东西

- **DeepSeek API Key**（配置里会抹掉，需要重新填）
- **微信插件账号**（openclaw-weixin 的 session token，建议重新扫码）
- **Gateway 密码**（你新电脑设一个新密码就行）

---

## 五、长期更好的方案：Git 仓库

不如干脆把这个随身包放到 GitHub 私有仓库：

```bash
# 初始化
git init oc-portable
git remote add origin git@github.com:yourname/oc-portable.git
git add .
git commit -m "🎒 陈平安随身包 v1"
git push

# 到了新电脑直接 git clone
git clone git@github.com:yourname/oc-portable.git
```

优点：
- 版本控制，改了啥一目了然
- 不用 U 盘/网盘传来传去
- 在新电脑 `git pull` 就到最新版
- 配置里的敏感信息可以上 `git-crypt` 加密

---

## 六、推荐路线图

```
Phase 1（今天就能做）→ 打随身包 zip，放网盘/微信文件
Phase 2（有空搞）   → 建 GitHub 私有仓库，推上去
Phase 3（进阶）     → 写一个 install.ps1，一键完成所有
Phase 4（终极形态） → 做个 Docker 镜像，不管什么系统拉起来就能用
```

---

## 七、我的建议

**选方案 B：GitHub 私有仓库 + setup.ps1**

一份代码，两行命令，走到哪跟到哪：

```bash
# 新电脑上
git clone https://github.com/你的名字/oc-portable.git
cd oc-portable
powershell -ExecutionPolicy Bypass -File setup.ps1
```

之后再想加什么功能（websocket 对话、环境检测、新面板），直接在仓库里改，`git push` 完事。

---

想先试哪个方案？要不我现在就开始：
1. 打包随身包 zip 给你
2. 还是直接帮你建个 GitHub 私有仓库推上去？
