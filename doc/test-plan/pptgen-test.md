# Zhangqiling-Desktop PPT Generation 测试计划

## 1. 总体目标

验证 [PPT Generation PRD](../prd/pptgen.md) 的入口、表单、生成进度与本地拼装保存，并保证生成文件结构与 PoC 成品一致（每页全幅图片 + SVG 内嵌）。通用规则遵循 [测试规范](../test.md)。

## 2. Suite 与验证边界

| Suite | 范围 |
| --- | --- |
| form | 主题必填校验与材料可空、文件导入、页数与风格选择 |
| run | 任务创建、进度轮询、逐页缩略图、失败与登录失效提示 |
| assemble | PPTX 拼装结构、尺寸、自检与保存落盘 |

正式 case 归入 `tests/case/pptgen/<suite>/<caseId>.e2e.test.ts`，通过真实 Electron UI 及生产 Main、IPC 和服务执行。生成任务依赖官方服务与桌面账号会话，使用独立测试账号环境；服务端逐页生成耗时以真实任务为准，不用本地假数据证明生成质量。

拼装层另有结构校验（不依赖 UI）：用任意 SVG 页集合调用拼装，断言产物可被解析、幻灯片数/SVG 部件数/svgBlip 数等于页数、PNG 为 2560×1440、幻灯片尺寸为 12192000×6858000 EMU，并与 PoC 成品做部件清单层面对照（允许差异仅 docProps、printerSettings、thumbnail 与媒体命名）。

材料文字提取另有单元校验（不依赖 UI）：`tests/case/unit/pptgen` 用固定样本（`tests/fixtures/pptgen`）断言 docx 段落提取、pptx 按幻灯片页序提取与 pdf 文本层逐页提取的结果，并覆盖不支持的扩展名与损坏文件的失败路径，随提取模块改动定向执行。

### 执行

**隔离源码回归。** 使用已登录测试账号的源码环境，执行 `pnpm test:e2e:source --domain pptgen`，覆盖表单校验、一次 6 页真实生成与落盘打开检查。

**拼装结构校验。** 对拼装产物运行结构断言（见上），随拼装器改动定向执行，不依赖账号与网络。

**国内正式包。** 仅当发布影响范围涉及 PPT 生成、账号会话或拼装依赖时，按 [候选包发布流程](../deploy/release.md#22-影响评估) 定向回归本域用例。
