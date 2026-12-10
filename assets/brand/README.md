# Zhangqiling Logo 资源包

这个目录是 Zhangqiling 的 logo 成品包，可以直接复制到其他项目或设计资料里使用。当前品牌图为张起灵 Q 版形象；文件名中的 `ncurator` 仅是保留的技术标识。

## 主要文件

- `ncurator-logo-1024.png`：主 PNG 图标，适合应用内展示和高清场景。
- `ncurator-logo-windows-1024.png`：Windows 专用母版。
- `ncurator-logo.icns`：macOS 应用图标，与 `build/icon.icns` 一致。
- `ncurator-logo.ico`：Windows 多尺寸应用图标，与 `build/icon.ico` 一致。
- `ncurator-logo.svg` / `ncurator-logo-small.svg`：旧版矢量源文件，仅作历史素材保留，不用于当前应用界面或打包。

## PNG 尺寸

`png/` 目录里放的是当前张起灵品牌图的不同尺寸透明底 PNG：

- `ncurator-logo-1024.png`
- `ncurator-logo-512.png`
- `ncurator-logo-256.png`
- `ncurator-logo-128.png`
- `ncurator-logo-64.png`
- `ncurator-logo-48.png`
- `ncurator-logo-32.png`
- `ncurator-logo-24.png`
- `ncurator-logo-16.png`

## 当前项目使用位置

- `src/renderer/index.html`：启动画面内嵌当前品牌图。
- `assets/brand/png/ncurator-logo-24.png`：主界面侧栏品牌头像。
- `resources/icon.png`：主进程窗口、托盘与通知图标。
- `build/icon.png`：Linux 打包图标。
- `build/icon.icns`：macOS 打包图标。
- `build/icon.ico`：Windows 打包、任务栏、快捷方式与安装包图标。
- `src/renderer/src/assets/icon.png`：渲染层备用图标资源。

`electron-builder.yml` 已经显式指定：

- Windows 使用 `build/icon.ico`
- macOS 使用 `build/icon.icns`
- Linux 使用 `build/icon.png`
