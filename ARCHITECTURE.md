# 架构

```
src/core      与界面无关的核心（可在 Worker / Node 中运行）
  model.ts      场景文档：纯 JSON，编辑器、物理、存档共用的唯一契约
  geometry/     手绘识别、凹多边形分解、渐开线齿轮、Voronoi 碎裂
  sim/          SimWorld（Planck/Box2D）、自定义约束、SimHost、Worker
  logic/        信号流引擎与节点定义
  fluid/        PBF 粒子流体
src/state     zustand 文档与撤销历史；SimClient 持有实时状态（不进 React）
src/render    PixiJS 渲染与交互
src/labs      光学、电磁、进化、3D、手势：互相独立，按需加载
src/content   示例与关卡
src/io        存档与导出
```

## 关键决定
- **2D 引擎选 Planck（Box2D 的 JS 实现）而非 Rapier**：需要齿轮、滑轮、轮轴约束和约束反力读数（断裂模型、测力计），Rapier 的 JS 接口没有这些。代价是单线程 JS，大规模堆叠吞吐低于 WASM。3D 使用 Rapier3D。
- **物理与渲染分离**：物理在 Worker 中固定步长推进；渲染线程每帧发一次 tick，未返回前不重发，所以物理再慢也不会卡住画面。
- **文档不可变**：编辑只产生新文档，按引用差量同步到运行中的世界；撤销历史直接保存引用。
- **弹簧用显式力**（半隐式欧拉），以保证 k、c 有真实单位且能量守恒；刚度过高时切换隐式公式防止发散。
- **自定义约束**（液压缸、皮带、万向节）写在 Box2D 速度求解器内部，与其他约束一起迭代。
- 样式使用手写 CSS 变量而非 Tailwind：界面密集且需要三套主题，变量更直接。
