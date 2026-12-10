<p align="center">
  <img src="./assets/brand/ncurator-logo-1024.png" alt="张起灵" width="96" />
</p>

<h1 align="center">张起灵</h1>

<p align="center"><strong>本地办公与视频创作剪辑的 AI 助手</strong></p>

<p align="center">
  <strong>简体中文</strong> · <a href="./README.en.md">English</a>
</p>

<p align="center">
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-AGPL--3.0-blue" alt="License: AGPL-3.0-only" /></a>
  <img src="https://img.shields.io/badge/Windows-x64-0078D4" alt="Windows x64" />
  <img src="https://img.shields.io/badge/macOS-Apple%20silicon-333333" alt="macOS Apple silicon" />
</p>

<p align="center">
  <a href="https://github.com/dlin02563-web/zhangqiling">GitHub 仓库</a> ·
  <a href="https://github.com/dlin02563-web/zhangqiling/releases">下载发布</a>
</p>

<p align="center">
  <a href="https://github.com/dlin02563-web/zhangqiling/releases"><strong>下载 Windows</strong></a> ·
  <a href="https://github.com/dlin02563-web/zhangqiling/releases"><strong>下载 macOS（Apple 芯片）</strong></a>
</p>

## 架构设计

<p align="center">
  <img src="./assets/readme/architecture.zh.png" alt="任务交给大模型，由其自主调用文件、网络和终端能力，最终交付后由人审核阅读" width="1100" />
</p>

## 能力

| 能力            | 说明                                                                 |
| --------------- | -------------------------------------------------------------------- |
| 📄 办公文件处理 | 读取、创建和编辑 DOCX、PPTX、XLSX 与纯文本文件，支持 PDF 阅读        |
| 🧠 本地知识库   | 支持大量文件索引处理，检索内容并引用来源                             |
| 🗂️ 长期记忆     | 按伙伴记住合作偏好与项目背景，确认后在后续任务中沿用，可查看和编辑 |
| 🔍 网页搜索     | 搜索网络信息、读取网页内容，并可操作内置浏览器                       |
| 💻 本地终端     | 执行本地命令和脚本，完成数据处理与任务自动化                         |
| 🧩 自定义 Skill | 创建、导入和编辑 Skill，按伙伴启用、按需加载，也可通过对话维护，复用工作流程与交付规范 |
| ✍️ 改动审核     | 查看修改记录，审核改动差异，回退支持的文件改动                       |
| 🔗 WPS 联动     | 点击 AI 改动处，在 WPS 中打开文档并定位；AI 修改或回退后自动刷新文档 |
| ⏰ 定时任务     | 按计划执行任务，复用伙伴的资料与模型配置                             |

WPS 联动需启用加载项，改动定位需将 WPS 设为默认打开方式。

## 快速开始

1. 下载并安装 Windows 或 macOS 版本。
2. 选择可用模型，或配置自己的服务地址与 API Key。
3. 创建伙伴、添加工作目录，开始交代任务。使用知识库时，先下载向量模型并建立索引。

## Roadmap

当前进展与后续计划，欢迎一起讨论和参与：

| 方向              | 说明                                                                                     | 状态      |
| ----------------- | ---------------------------------------------------------------------------------------- | --------- |
| 🔤 知识库英文支持 | 知识库支持英文向量与索引                                                                 | ⏳ 计划中 |
| 🧩 Skill 集成     | 接入和管理用户自定义、第三方 Skill，由 [@AntonyLang](https://github.com/AntonyLang) 完成 | ✅ 已完成 |
| 🔌 扩展生态       | 接入企业微信、邮箱等平台，扩展办公协作能力（通过官方 Skill 的形式扩展）                   | ⏳ 计划中 |
| 📱 手机端         | 打通手机与电脑通讯                                                                       | ⏳ 计划中 |
| 🧭 浏览器数据导入 | 导入用户浏览器数据，优先支持书签与历史记录                                               | ⏳ 计划中 |
| 🎬 视频创作与剪辑 | 支持视频内容创作与剪辑                                                                   | 🚧 开发中 |
| 🧠 伙伴记忆       | 建立长期记忆                                                                             | ✅ 已实现 |

## 参与项目

### 反馈与贡献

- 问题、需求与提问：[Issues](https://github.com/dlin02563-web/zhangqiling/issues)
- 代码、测试与文档贡献：[贡献指南](./CONTRIBUTING.md)

### 关于本仓库

本项目基于 [Zhangqiling](https://github.com/Yoan98/Ncurator) 修改发布，内置服务已替换为自有服务；按 AGPL-3.0 许可证要求，修改后的源代码在本仓库公开。

### 开发环境

建议使用 Node.js 22、pnpm 9.12.2、Python 3.12。

## 许可证

采用 [AGPL-3.0-only](./LICENSE)，允许遵守许可证的商业使用。第三方组件保留各自许可证。

## 友链

- [LinuxDo 社区](https://linux.do/)

## 常见问题

### Mac 安装问题

macOS 安装后提示“已损坏”或无法打开时，可右键点击应用选择「打开」，或在「系统设置 → 隐私与安全性」中允许打开。

## 贡献者

感谢所有贡献代码、文档、测试和反馈的朋友！以下展示仓库的代码贡献者，点击可查看完整列表。

[![贡献者](https://contrib.rocks/image?repo=dlin02563-web/zhangqiling)](https://github.com/dlin02563-web/zhangqiling/graphs/contributors)
