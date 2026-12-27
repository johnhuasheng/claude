# 物理沙盒 1.3.0 · PhysicsLab 早期版

保留物理实验室的早期实现，支持手绘图形、连接机构和实时动力学模拟，可与 1.5.1 版对照学习。

[手机与电脑浏览](https://johnhuasheng.github.io/project-gallery/claude/) · [作品目录](https://johnhuasheng.github.io/project-gallery/)

## 从这里开始

- [操作教程](https://github.com/johnhuasheng/claude/blob/main/docs/%E6%93%8D%E4%BD%9C%E6%95%99%E7%A8%8B.md)
- [早期源码](https://github.com/johnhuasheng/claude/tree/main/src)
- [新版项目](https://github.com/johnhuasheng/physicslab)

[MIT 许可](./LICENSE) · MIT 仅适用于 johnhuasheng 有权许可的原创程序代码。第三方代码、教程与示例、课程文档、数据、模型、硬件设计、字体和影音图片均保留各自权利及原许可。

---

## 原项目文档

# PhysicsLab 无限物理实验室

手绘式交互物理沙盒：画出图形，用关节、弹簧、齿轮、电机组装，点击运行，由物理引擎实时计算运动。

## 启动
- Windows：双击 `scripts\安装并启动.bat`（首次会自动准备 Node.js、安装依赖并打开窗口，之后离线可用）。
- 命令行：`npm install`，然后 `npm run dev`；生产构建 `npm run build`。
- 桌面版：`npm run desktop`；Windows 安装程序双击 `scripts\生成安装包.bat` 或 `npm run dist:win`。

## 测试
- `npm test`：物理公式、几何识别等单元测试。
- `npm run build` 后 `npm run e2e`：浏览器真实操作验收，可加名称只跑一项，如 `node e2e/run.mjs three`。
- `node e2e/desktop.mjs`：桌面外壳；`node e2e/perf.mjs`：大量物体性能。

接手开发先读 `docs/项目交接.md`。更多见 `docs/操作教程.md`、`ARCHITECTURE.md`、`PROGRESS.md`、`TEST_REPORT.md`。
