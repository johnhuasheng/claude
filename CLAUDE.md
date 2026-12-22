# 给后续开发者（含 AI）的约定
- 单位全部 SI；y 轴向上；角度弧度，逆时针为正；电机 dir=1 为顺时针。
- 不得用动画冒充物理，不得用随机数冒充数据。做不到就写进 TEST_REPORT.md 和 TODO.md。
- 物理改动后跑 `npm test`；界面改动后 `npm run build` 再跑 e2e。
- `src/core` 不得依赖 DOM 或 React。
- 3D 界面不得直接改物理世界，只能通过 `Link3` 发命令；新的运行时行为写进 `host3.ts` 的 Runner，这样可在 vitest 中直接测试。
- 关节约定：a 为基体（null 表示背景），b 为转子。
- `scripts/*.ps1` 必须是带 BOM 的 UTF-8 和 CRLF，`.bat` 内容只用 ASCII。
