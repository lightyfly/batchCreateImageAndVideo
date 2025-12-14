# BatchGenStudio 使用说明（简版）

## 启动与环境
- 依赖：Node.js 20，已配置 nvm。
- 安装：`nvm use 20 && npm install`
- 开发调试：`nvm use 20 && npm run dev`（会启动 Electron + Vite）
- 生产构建：`npm run build`

## 主界面标签
- **文生图**：批量从文案生成图片。
- **图生视频**：批量从图片生成视频。
- **设置**：接口和运行参数配置。

## 导入与场景管理
- **导入场景（CSV/JSON）**：上传文件创建场景。支持列：`name`（可选）、`prompt`、`negativePrompt`（可选）、`stylePrompt`（可选）。
- 列表操作：
  - 多选/全选：用于批量启动。
  - 文本框直接编辑 `prompt`，失焦自动保存。
  - 文生图：可填“角色参考图路径”。
  - 图生视频：需填写“输入图路径”，或用下方图片导入按钮绑定。
- 行内按钮：
  - **重新生成**：单个场景重新提交。
  - **历史**：打开历史抽屉，查看已落盘资产，支持“打开 / 在访达中显示”。
  - **取消**：取消当前场景的 Job（主进程记录为 canceled）。

## 文生图页（Global Style & API）
- **全局风格提示**：可选，全局添加在最终 prompt 顶部。
- **接口配置（文生图）**：
  - 模型：对应后端文生图模型名。
  - 额外参数（JSON）：传入接口的附加参数（与 settings.extraParamsText2Image 对应）。
- **开始批量生成**：对选中或全部场景依次入队；队列并发来自“设置”中的 concurrency。

## 图生视频页
- **接口配置（图生视频）**：同上，模型/额外参数对应 image2video。
- **导入场景（CSV/JSON）**：同文生图。
- **从文件夹导入图片**：选择包含图片的目录，按顺序绑定到选中的场景（或全部场景）。
- **从文生图历史导入**：输入资产 ID（逗号分隔），按顺序绑定到选中的场景。
- **开始批量生成**：需要所有选中场景已绑定输入图，否则会提示。

## 进度与历史
- 行内显示：状态（未开始/排队中/进行中/成功/失败/已取消）+ 进度条。
- 主进程事件：`scenes:progress` 和 `jobs:progress` 驱动实时刷新。
- 历史抽屉：展示当前场景的资产记录，可直接打开或在访达中显示。

## 设置页（API & 运行参数）
- **基础 URL**：后端服务基址（例如 `https://api.example.com`）。
- **API Key**：鉴权使用。
- **文生图模型 / 图生视频模型**：对应接口需要的模型名。
- **并发数**：队列并发（PQueue concurrency）。
- **轮询间隔（毫秒）**：任务轮询间隔。
- **输出目录**：资产落盘根目录。
- **额外参数（文生图/图生视频）**：JSON 字符串，透传到提交 payload。
- 保存后会持久化到 `~/Documents/BatchGenStudio/settings.json`。

## IPC 与数据落盘
- 数据库：`~/Documents/BatchGenStudio/data.db`，表 scenes/jobs/assets。
- 输出：`~/Documents/BatchGenStudio/outputs/{text2image|image2video}/{sceneId}/...`
- 主进程 IPC 渠道：
  - 场景：`scenes:importText2Image` / `scenes:importImage2Video` / `scenes:listByType` / `scenes:update` / `scenes:getAssets`
  - 批量：`text2image:startBatch` / `text2image:regenerate` / `image2video:startBatch` / `image2video:regenerate`
  - 图生视频导入：`image2video:importFolder` / `image2video:importFromText2Image`
  - 设置：`settings:get` / `settings:update`
  - 队列：`jobs:cancel` / `jobs:queueStatus`
  - Shell：`shell:openPath` / `shell:showItemInFolder`

## 常见问题
- 端口占用：`PORT=5174 npm run dev` 指定新端口。
- better-sqlite3 ABI：如 Electron/Node 版本变更，运行 `npm rebuild better-sqlite3 --runtime=electron --target=<ElectronVersion> --dist-url=https://electronjs.org/headers`。
- JSON 校验：接口额外参数需有效 JSON，保存/开始时若异常会提示。
