# BatchGenStudio 使用说明

本项目是一个基于 Electron + React 的批量图生图 / 图生视频工具，支持多家接口（apicore / aicso / Google 原生），包含队列、项目目录管理、场景导入、历史查看等功能。

## 开发与构建
- 安装依赖：`npm install`
- 开发模式（自动构建主/渲染）：`npm run dev`
- 构建产物：`npm run build`（输出在 `dist/`）
- 清理：`dist/`、`out/`、`node_modules/` 等无需提交到仓库。

## 核心功能
1) **项目管理**：在页面顶部选择/创建项目目录，生成的图片和视频会保存到该目录。
2) **场景导入**：按钮“导入场景（CSV / JSON）”，CSV/JSON 支持列 `name` / `prompt` / `negativePrompt` / `stylePrompt`。
3) **接口配置**：
   - 图生图 / 图生视频分别填写模型。
   - 基础 URL、API Key、额外参数在设置页统一配置。支持 provider：apicore / aicso / google。
4) **队列运行**：批量生成会进入队列，按“并发数”顺序执行；队列状态条显示运行/等待数量和进度。
5) **历史与重试**：场景行可查看历史缩略图、重新生成；图生视频需为每个场景绑定输入图片。

## 运行步骤
1. 进入设置页：配置基础 URL、模型、API Key（存于本地 `~/Documents/BatchGenStudio/settings.json`，不会提交）。
2. 选择/创建项目目录。
3. 导入场景（CSV/JSON）；图生视频可额外导入图片。
4. 选中场景或默认全选，点击“开始批量生成”。观察队列状态条与场景行进度。
5. 历史抽屉可查看生成文件，点击打开本地路径。

## 参数要点
- 图生图分辨率：可选 1:1 / 9:16 / 16:9。
- 图生视频（Google 原生）默认携带 `aspectRatio: '9:16'`，可在设置页的额外参数里覆盖。
- 全局角色：图生图提示词包含角色名时，会自动附带对应角色图片（在设置页配置）。

## 目录与安全
- 本地设置：`~/Documents/BatchGenStudio/settings.json`（含 API Key，不会随仓库提交）。
- 生成输出：默认项目目录（或你选择的目录）；构建产物 `dist/` 可删除。

## 常见问题
- **空白/接口错误**：检查基础 URL、模型名是否匹配 provider；Google 原生需 `x-goog-api-key`。
- **403 下载失败（Google 视频）**：已自动附加 `key` 参数；仍失败时检查 Key 和网络代理。
- **CSV 未导入**：确认列名与编码；支持 UTF-8。

## 提交前检查
- 确保未提交 `dist/`、`out/`、`node_modules/`、本地设置文件。
- 运行 `npm run lint`/`npm run build` 以确认无明显错误（如需要）。 
