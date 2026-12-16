# 签约指导测算池交互改造设计

日期：2026-12-02

## 目标

测算池由「手动勾选 + 点击开始测算」改为「锁定即具备资格，加入即自动测算」。

## 规则

1. 移除结果区「开始测算」按钮，测算由测算池成员变化自动触发。
2. 配置组解锁修改时，自动移出测算池，并刷新结果。
3. 只有状态为 `locked` 的配置组允许加入测算池；草稿组按钮禁用并提示。
4. 加入测算池后自动重新计算；移出、解锁移出、删除组同样自动刷新结果。

## 实现

- store 增加 `refreshPool()`：池为空时清空 `calcData`；非空时确保基础参数已加载后执行 `calculatePool()`，返回 `{ ok, results, blocked, message }`。
- `toggleCalcPool(groupId)` 改为异步：加入前校验锁定状态，变更成员后调用 `refreshPool()`。
- `unlockGroup(groupId)` 改为异步：置为 `draft`、从池中移除，若原本在池中则刷新结果。
- `deleteGroup(groupId)` 改为异步：删除后刷新剩余池成员结果。
- `ResultPanel` 删除「开始测算」按钮与 `handleCalculate`，测算池 chips 对草稿组禁用，点击后调用 store 动作并提示结果。
- `ConfigGroupCard` 的「加入测算池」按钮在草稿态禁用并提示；解锁、删除改为异步调用并提示。
- 影响文件：`src/store/signingGuidance.js`、`src/pages/SigningGuidancePage/components/ResultPanel.vue`、`ConfigGroupCard.vue`、`SigningGuidancePage/index.vue`。

## 异常处理

- 自动重算失败时保留池成员，结果区沿用现有阻断表格或错误提示。
- `calculating` 期间禁用池操作，避免并发重算。
- 池被清空时结果区展示空态提示。
