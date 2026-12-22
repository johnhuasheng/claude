# PhysicsLab 无限物理实验室

手绘式交互物理沙盒：画出图形，用关节、弹簧、齿轮、电机组装，点击运行，由物理引擎实时计算运动。

## 启动
- Windows：双击 `scripts\安装并启动.bat`（首次会自动安装依赖，需要已安装 Node.js 20 以上）。
- 命令行：`npm install`，然后 `npm run dev`；生产构建 `npm run build`。
- 桌面版：`npm run desktop`；打包 Windows 安装程序 `npm run dist:win`。

## 测试
- `npm test`：物理公式、几何识别等单元测试。
- `npm run build` 后 `node e2e/car.mjs`：浏览器真实鼠标操作验收。

更多见 `docs/操作教程.md`、`ARCHITECTURE.md`、`PROGRESS.md`、`TEST_REPORT.md`。
