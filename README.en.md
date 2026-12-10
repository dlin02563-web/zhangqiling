<p align="center">
  <img src="./assets/brand/ncurator-logo-1024.png" alt="Zhangqiling" width="96" />
</p>

<h1 align="center">Zhangqiling</h1>

<p align="center"><strong>An AI assistant for local office work and video creation and editing</strong></p>

<p align="center">
  <a href="./README.md">简体中文</a> · <strong>English</strong>
</p>

<p align="center">
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-AGPL--3.0-blue" alt="License: AGPL-3.0-only" /></a>
  <img src="https://img.shields.io/badge/Windows-x64-0078D4" alt="Windows x64" />
  <img src="https://img.shields.io/badge/macOS-Apple%20silicon-333333" alt="macOS Apple silicon" />
</p>

<p align="center">
  <a href="https://github.com/dlin02563-web/zhangqiling">GitHub repository</a> ·
  <a href="https://github.com/dlin02563-web/zhangqiling/releases">Releases</a>
</p>

<p align="center">
  <a href="https://github.com/dlin02563-web/zhangqiling/releases"><strong>Download for Windows</strong></a> ·
  <a href="https://github.com/dlin02563-web/zhangqiling/releases"><strong>Download for macOS (Apple silicon)</strong></a>
</p>

## Architecture Design

<p align="center">
  <img src="./assets/readme/architecture.en.png" alt="A task goes to a language model, which chooses file, web, and terminal tools, then delivers the result for human review" width="1100" />
</p>

Both distributions include Simplified Chinese and English interfaces. Choose a language and official service region in General settings. The domestic installer is named 张起灵 and updates from COS; the international installer is named Zhangqiling and updates from R2. Changing the service region does not change the update channel.

## Capabilities

| Capability              | What it does                                                                                            |
| ----------------------- | ------------------------------------------------------------------------------------------------------- |
| 📄 Office documents     | Read, create, and edit DOCX, PPTX, XLSX, and plain text; read PDFs                                      |
| 🧠 Local knowledge base | Index local folders and web material, retrieve content, and cite sources                                |
| 🗂️ Long-term memory    | Each partner remembers approved working preferences and project context for future tasks; view and edit them anytime |
| 🔍 Web search           | Search the web, read page content, and use the built-in browser                                         |
| 💻 Local terminal       | Run local commands and scripts for data processing and task automation                                  |
| 🧩 Custom Skills        | Create, import, and edit Skills; enable them per partner and load them as needed. Maintain reusable workflows and delivery requirements through chat |
| ✍️ Change review        | Preview results, inspect changes, and revert supported file edits                                       |
| 🔗 WPS integration      | Click an AI change to open the document at that location in WPS; auto-refresh after AI edits or reverts |
| ⏰ Scheduled tasks      | Run tasks on a schedule using a partner's material and model configuration                              |

WPS integration requires its add-in to be enabled. To jump to a change, set WPS as the default app for that file type. See the [setup guide](https://github.com/dlin02563-web/zhangqiling).

See the [website](https://github.com/dlin02563-web/zhangqiling/en) for demos and real task examples.

## Get started

1. Download and install the Windows or macOS app.
2. Choose an available model or configure your own endpoint and API key.
3. Create a partner, add a working folder, and give it a task. To use the knowledge base, download an embedding model and build an index first.

## Roadmap

Current progress and planned work. Join the discussion and help shape what comes next:

| Direction                    | Description                                                                                                   | Status       |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------- | ------------ |
| 🔤 English knowledge base    | English embedding models and indexing                                                                         | ⏳ Planned   |
| 🧩 Skill integration         | Connect and manage custom and third-party Skills. Implemented by [@AntonyLang](https://github.com/AntonyLang) | ✅ Completed |
| 🔌 Integration ecosystem     | Connect WeCom, email services, and other workplace platforms (through official Skills)                         | ⏳ Planned   |
| 📱 Mobile client             | Enable communication between your phone and computer                                                          | ⏳ Planned   |
| 🧭 Browser data import       | Import data from your browser, starting with bookmarks and history                                            | ⏳ Planned   |
| 🎬 Video creation and editing | Create and edit video content                                                                                 | 🚧 In development |
| 🧠 Partner memory            | Build long-term memory                                                                                        | ✅ Implemented |

## Get involved

### Feedback and contributions

- Bugs, feature requests, and questions: [Issues](https://github.com/dlin02563-web/zhangqiling/issues)
- Code, tests, and documentation: [Contribution guide](./CONTRIBUTING.en.md)

### About this repository

This project is a modified release of [NCurator](https://github.com/Yoan98/Ncurator), with the built-in services replaced by self-hosted ones. In accordance with the AGPL-3.0 license, the modified source code is published in this repository.

### Development environment

Recommended: Node.js 22, pnpm 9.12.2, and Python 3.12.

## License

Licensed under [AGPL-3.0-only](./LICENSE). Commercial use is permitted subject to compliance with the license. Third-party components retain their own licenses.

## FAQ

### Mac installation issues

If macOS reports that the app is damaged or cannot be opened, right-click the app and choose "Open", or allow it under System Settings → Privacy & Security.

## Contributors

Thank you to everyone who contributes code, documentation, testing, and feedback to Zhangqiling! The image below shows the repository's code contributors. Click it to see the full list.

[![Contributors](https://contrib.rocks/image?repo=dlin02563-web/zhangqiling)](https://github.com/dlin02563-web/zhangqiling/graphs/contributors)
