/**
 * 收益归因页面 · 模拟数据
 * 说明：全部为示例数据，非结算结果；切换筛选条件时按系数派生，便于演示交互。
 *
 * 数据口径（页面内所有数字均遵循以下约束）：
 * 1. 调度新增收益 = 电度费节省 + 需量费节省；
 * 2. 全部工厂 = 优胜一厂 + 优胜二厂 + 优胜三厂（逐项四舍五入后相加，保证页面加总一致）；
 * 3. 峰谷套利 = 电度费节省；光伏新增消纳待验证，不填金额、不计入合计；
 * 4. 需量费节省 = 需量削减 × 需量单价（36.1 元/kW，广东两部制口径）；
 * 5. 事件为抽样明细，单次金额按所属工厂份额派生，不构成月度合计。
 */

const round2 = (value) => Math.round(value * 100) / 100;
const fmt = (value) => Number(value).toLocaleString("zh-CN");

export const projectOptions = [
  { value: "shengyou", label: "晓东优胜项目", factor: 1 },
  { value: "shifan", label: "晓东示范项目", factor: 0.88 },
  { value: "erqi", label: "晓东二期项目", factor: 0.74 },
];

// factor 为各工厂在项目内的收益份额，三家之和必须为 1
export const factoryOptions = [
  { value: "all", label: "全部工厂", factor: 1 },
  { value: "y1", label: "优胜一厂", factor: 0.56 },
  { value: "y2", label: "优胜二厂", factor: 0.29 },
  { value: "y3", label: "优胜三厂", factor: 0.15 },
];

export const monthOptions = [
  { value: "2026年07月", factor: 0.86 },
  { value: "2026年08月", factor: 0.92 },
  { value: "2026年09月", factor: 1 },
  { value: "2026年10月", factor: 1.08 },
  { value: "2026年11月", factor: 1.05 },
  { value: "2026年12月", factor: 1.12 },
];

const DEMAND_PRICE = 36.1; // 广东需量电价（元/kW·月）
const BASE_DEMAND_POWER = 800; // 全部工厂月度削减需量（kW）
const BASE_ENERGY = 9.6; // 全部工厂月度电度费节省（万元）
const BASE_DEMAND = round2((BASE_DEMAND_POWER * DEMAND_PRICE) / 10000); // 2.89 万元

const factoryShare = (label) =>
  factoryOptions.find((item) => item.label === label)?.factor || 1;

const STATUS = {
  confirmed: { label: "已确认", tone: "green" },
  pending: { label: "待验证", tone: "amber" },
  monthly: { label: "月度确认", tone: "purple" },
};

const BASIS_ROWS = [
  {
    type: "光伏消纳",
    icon: "bi bi-sun",
    badge: "待验证",
    tone: "amber",
    desc: "对比基线与实际消纳，补齐独立证据。",
  },
  {
    type: "峰谷套利",
    icon: "bi bi-bar-chart-line",
    badge: "已确认（示例）",
    tone: "green",
    desc: "分时购电成本差额，已计放电损耗抵扣。",
  },
  {
    type: "需量削减",
    icon: "bi bi-speedometer2",
    badge: "月度确认（示例）",
    tone: "purple",
    desc: "（基线需量 − 结算需量）× 需量单价。",
  },
];

const hourLabels = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"));
const dayLabels = ["01", "05", "09", "13", "17", "21", "25", "29"];

const pad2 = (n) => String(n).padStart(2, "0");
const addHours = (time, hours) => {
  const [h, m] = time.split(":").map(Number);
  const total = h * 60 + m + hours * 60;
  return `${pad2(Math.floor(total / 60) % 24)}:${pad2(total % 60)}`;
};

/* ---------------- 事件详情构造 ---------------- */

// 谷充峰放：充电 6 小时、放电 5 小时，功率随事件规模派生，电量与金额严格对应
function buildArbitrageDetail(def, scale, mm) {
  const chargeKwh = Math.round(3600 * scale);
  const dischargeKwh = Math.round(3000 * scale);
  const powerIn = Math.round(chargeKwh / 6);
  const powerOut = Math.round(dischargeKwh / 5);
  const dischargeRevenue = Math.round(dischargeKwh * 1.2);
  const chargeCost = Math.round(chargeKwh * 0.4);
  const net = dischargeRevenue - chargeCost;
  const startHour = Number(def.from.slice(0, 2));

  return {
    amount: net,
    amountText: `${fmt(net)} 元`,
    from: { time: def.from, label: "谷段充电（低电价）", sub: "0.40 元/kWh" },
    to: { time: "17:00", label: "峰段放电（高电价）", sub: "1.20 元/kWh" },
    calc: [
      { label: "放电收益", value: `${fmt(dischargeRevenue)} 元` },
      { op: "−" },
      { label: "充电成本", value: `${fmt(chargeCost)} 元` },
      { op: "=" },
      { label: "新增收益", value: `${fmt(net)} 元`, strong: true },
    ],
    note: "已包含损耗影响·示例。",
    curve: {
      unit: "kW",
      labels: hourLabels,
      series: [
        {
          name: "充电功率",
          color: "#2f7de1",
          values: hourLabels.map((_, i) =>
            i >= startHour && i < startHour + 6 ? powerIn : 0,
          ),
        },
        {
          name: "放电功率",
          color: "#a259f7",
          values: hourLabels.map((_, i) => (i >= 17 && i <= 21 ? powerOut : 0)),
        },
      ],
    },
    logs: [
      {
        time: `${mm}-${def.day} ${def.from}`,
        action: "开始谷段充电",
        power: `${fmt(powerIn)} kW`,
      },
      {
        time: `${mm}-${def.day} ${addHours(def.from, 6)}`,
        action: "充电完成，SOC 95%",
        power: "—",
      },
      {
        time: `${mm}-${def.day} 17:00`,
        action: "开始峰段放电",
        power: `${fmt(powerOut)} kW`,
      },
      { time: `${mm}-${def.day} 22:00`, action: "放电结束，SOC 15%", power: "—" },
    ],
    breakdown: [
      { item: "放电电量", value: `${fmt(dischargeKwh)} kWh` },
      { item: "放电电价", value: "1.20 元/kWh" },
      { item: "充电电量", value: `${fmt(chargeKwh)} kWh` },
      { item: "充电电价", value: "0.40 元/kWh" },
      { item: "往返效率", value: "83.3%" },
      { item: "损耗影响", value: "已计入（示例）" },
    ],
  };
}

function buildSolarDetail(def, scale, mm) {
  const kwh = Math.round(1200 * scale);
  const surplusPower = Math.round(420 * scale);
  const startPower = Math.round(380 * scale);

  return {
    amount: null,
    amountText: "—",
    from: { time: def.from, label: "光伏富余", sub: `富余电量 ${fmt(kwh)} kWh` },
    to: { time: def.to, label: "储能消纳", sub: `充电功率 ${fmt(surplusPower)} kW` },
    calc: [
      { label: "新增消纳收益", value: "待验证" },
      { op: "=" },
      { label: "暂不填金额", value: "—", strong: true },
    ],
    note: "现有项目测算未单独证明新增消纳收益，暂不填金额。",
    curve: {
      unit: "kW",
      labels: ["06", "07", "08", "09", "10", "11", "12", "13", "14", "15", "16", "17", "18"],
      series: [
        {
          name: "光伏富余功率",
          color: "#f0a02a",
          values: [0, 40, 160, 300, 380, 420, 410, 420, 350, 260, 150, 60, 0].map((v) =>
            Math.round(v * scale),
          ),
        },
        {
          name: "储能充电功率",
          color: "#2f7de1",
          values: [0, 20, 120, 260, 340, 420, 400, 410, 300, 210, 120, 40, 0].map((v) =>
            Math.round(v * scale),
          ),
        },
      ],
    },
    logs: [
      {
        time: `${mm}-${def.day} ${addHours(def.from, -1)}`,
        action: "识别光伏富余",
        power: `${fmt(startPower)} kW`,
      },
      {
        time: `${mm}-${def.day} ${def.from}`,
        action: "启动富余充电",
        power: `${fmt(surplusPower)} kW`,
      },
      {
        time: `${mm}-${def.day} ${def.to}`,
        action: "暂停充电，负荷回升",
        power: "—",
      },
      {
        time: `${mm}-${def.day} ${addHours(def.to, 1)}`,
        action: "标记待验证",
        note: "待补独立计量证据",
      },
    ],
    breakdown: [
      { item: "富余电量", value: `${fmt(kwh)} kWh` },
      { item: "计量口径", value: "光伏表 + 并网点表" },
      { item: "证据状态", value: "待补独立证据" },
      { item: "结算处理", value: "暂不入账" },
    ],
  };
}

function buildDemandDetail(scale, monthLabel) {
  const baseline = Math.round(2600 * scale);
  const settle = Math.round(1800 * scale);
  const net = Math.round((baseline - settle) * DEMAND_PRICE);

  return {
    amount: net,
    amountText: `${fmt(net)} 元`,
    from: { time: "月初", label: "基线需量", sub: `${fmt(baseline)} kW` },
    to: { time: "月末", label: "结算需量", sub: `${fmt(settle)} kW` },
    calc: [
      { label: "基线需量", value: `${fmt(baseline)} kW` },
      { op: "−" },
      { label: "结算需量", value: `${fmt(settle)} kW` },
      { op: "×" },
      { label: "需量单价", value: `${DEMAND_PRICE} 元/kW` },
      { op: "=" },
      { label: "需量削减收益", value: `${fmt(net)} 元`, strong: true },
    ],
    note: "按月确认入账，不逐日累加。",
    curve: {
      unit: "kW",
      labels: dayLabels,
      series: [
        {
          name: "基线需量",
          color: "#a259f7",
          values: dayLabels.map((_, i) => baseline - i * 4),
        },
        {
          name: "实际需量",
          color: "#2f7de1",
          values: dayLabels.map((_, i) => settle + (i % 3) * 40),
        },
      ],
    },
    logs: [
      { time: `${monthLabel} 01`, action: "锁定基线需量", power: `${fmt(baseline)} kW` },
      {
        time: `${monthLabel} 12`,
        action: "需量偏高，触发限功率策略",
        power: `${fmt(settle + 60)} kW`,
      },
      { time: `${monthLabel} 26`, action: "限制最大需量生效", power: `${fmt(settle)} kW` },
      { time: `${monthLabel} 30`, action: "月度结算确认", power: `${fmt(settle)} kW` },
    ],
    breakdown: [
      { item: "基线需量", value: `${fmt(baseline)} kW` },
      { item: "结算需量", value: `${fmt(settle)} kW` },
      { item: "削减需量", value: `${fmt(baseline - settle)} kW` },
      { item: "需量单价", value: `${DEMAND_PRICE} 元/kW` },
      { item: "核算周期", value: "自然月" },
      { item: "入账方式", value: "月度一次性" },
    ],
  };
}

/* ---------------- 事件定义 ---------------- */
/* 谷充峰放统一为 6 小时充电窗口；需量事件 ratio 固定 1，金额等于该厂月度需量收益 */

const EVENT_DEFS = {
  e1: {
    id: "EV-0918-001",
    day: "18",
    from: "00:00",
    to: "06:00",
    factory: "优胜一厂",
    action: "谷充峰放",
    attribution: "峰谷套利",
    status: "confirmed",
    type: "arbitrage",
    ratio: 1,
  },
  e2: {
    id: "EV-0918-002",
    day: "18",
    from: "11:00",
    to: "13:00",
    factory: "优胜一厂",
    action: "光伏富余充电",
    attribution: "新增消纳",
    status: "pending",
    type: "solar",
    ratio: 1,
  },
  e3: {
    id: "EV-0930-M01",
    monthly: true,
    factory: "优胜二厂",
    action: "限制最大需量",
    attribution: "需量削减",
    status: "monthly",
    type: "demand",
    ratio: 1,
  },
  e4: {
    id: "EV-0919-001",
    day: "19",
    from: "01:00",
    to: "07:00",
    factory: "优胜三厂",
    action: "谷充峰放",
    attribution: "峰谷套利",
    status: "confirmed",
    type: "arbitrage",
    ratio: 0.72,
  },
  e5: {
    id: "EV-0930-M02",
    monthly: true,
    factory: "优胜一厂",
    action: "限制最大需量",
    attribution: "需量削减",
    status: "monthly",
    type: "demand",
    ratio: 1,
  },
  e6: {
    id: "EV-0920-001",
    day: "20",
    from: "08:00",
    to: "14:00",
    factory: "优胜二厂",
    action: "谷充峰放",
    attribution: "峰谷套利",
    status: "confirmed",
    type: "arbitrage",
    ratio: 0.86,
  },
  e7: {
    id: "EV-0921-001",
    day: "21",
    from: "00:30",
    to: "06:30",
    factory: "优胜一厂",
    action: "谷充峰放",
    attribution: "峰谷套利",
    status: "confirmed",
    type: "arbitrage",
    ratio: 1.12,
  },
  e8: {
    id: "EV-0922-001",
    day: "22",
    from: "10:00",
    to: "14:00",
    factory: "优胜三厂",
    action: "光伏富余充电",
    attribution: "新增消纳",
    status: "pending",
    type: "solar",
    ratio: 0.8,
  },
  e9: {
    id: "EV-0923-001",
    day: "23",
    from: "01:00",
    to: "07:00",
    factory: "优胜二厂",
    action: "谷充峰放",
    attribution: "峰谷套利",
    status: "confirmed",
    type: "arbitrage",
    ratio: 0.94,
  },
  e10: {
    id: "EV-0924-001",
    day: "24",
    from: "12:00",
    to: "15:00",
    factory: "优胜一厂",
    action: "光伏富余充电",
    attribution: "新增消纳",
    status: "pending",
    type: "solar",
    ratio: 1.25,
  },
  e11: {
    id: "EV-0925-001",
    day: "25",
    from: "02:00",
    to: "08:00",
    factory: "优胜三厂",
    action: "谷充峰放",
    attribution: "峰谷套利",
    status: "confirmed",
    type: "arbitrage",
    ratio: 0.66,
  },
  e12: {
    id: "EV-0926-001",
    day: "26",
    from: "09:00",
    to: "11:00",
    factory: "优胜二厂",
    action: "光伏富余充电",
    attribution: "新增消纳",
    status: "pending",
    type: "solar",
    ratio: 0.7,
  },
  e13: {
    id: "EV-0927-001",
    day: "27",
    from: "00:00",
    to: "06:00",
    factory: "优胜一厂",
    action: "谷充峰放",
    attribution: "峰谷套利",
    status: "confirmed",
    type: "arbitrage",
    ratio: 1.18,
  },
  e14: {
    id: "EV-0928-001",
    day: "28",
    from: "13:00",
    to: "16:00",
    factory: "优胜三厂",
    action: "光伏富余充电",
    attribution: "新增消纳",
    status: "pending",
    type: "solar",
    ratio: 0.9,
  },
  e15: {
    id: "EV-0929-001",
    day: "29",
    from: "01:00",
    to: "07:00",
    factory: "优胜二厂",
    action: "谷充峰放",
    attribution: "峰谷套利",
    status: "confirmed",
    type: "arbitrage",
    ratio: 0.82,
  },
};

const EVENT_POOL = {
  all: [
    "e1",
    "e2",
    "e4",
    "e6",
    "e7",
    "e8",
    "e9",
    "e10",
    "e11",
    "e12",
    "e13",
    "e14",
    "e15",
    "e3",
    "e5",
  ],
  y1: ["e1", "e2", "e5", "e7", "e10", "e13"],
  y2: ["e3", "e6", "e9", "e12", "e15"],
  y3: ["e4", "e8", "e11", "e14"],
};

function buildEvent(key, seed, monthLabel, mm) {
  const def = EVENT_DEFS[key];
  // 事件按其所属工厂份额派生，在任一筛选下金额保持一致
  const eventScale = seed * factoryShare(def.factory) * (def.ratio || 1);
  let detail;
  if (def.type === "arbitrage") detail = buildArbitrageDetail(def, eventScale, mm);
  else if (def.type === "solar") detail = buildSolarDetail(def, eventScale, mm);
  else detail = buildDemandDetail(eventScale, monthLabel);

  const seq = def.id.slice(-3);
  const eventId = def.monthly ? `EV-${mm}30-${seq}` : `EV-${mm}${def.day}-${seq}`;

  return {
    key,
    id: eventId,
    time: def.monthly ? `${monthLabel}（月度）` : `${mm}-${def.day} ${def.from} – ${def.to}`,
    factory: def.factory,
    action: def.action,
    attribution: def.attribution,
    amountText: detail.amountText,
    status: STATUS[def.status],
    detail,
  };
}

/* ---------------- 汇总快照 ---------------- */

export function buildSnapshot({ project, factory, month }) {
  const projectOpt = projectOptions.find((item) => item.value === project) || projectOptions[0];
  const factoryOpt = factoryOptions.find((item) => item.value === factory) || factoryOptions[0];
  const monthOpt = monthOptions.find((item) => item.value === month) || monthOptions[2];

  const scopeFactor = projectOpt.factor * monthOpt.factor;
  const scopedFactories = factoryOptions.filter((item) => item.value !== "all");

  // 全部工厂 = 三家工厂逐项四舍五入后的加总，保证页面上的数字可以手工核对
  const energy =
    factoryOpt.value === "all"
      ? round2(
          scopedFactories.reduce(
            (sum, item) => sum + round2(BASE_ENERGY * scopeFactor * item.factor),
            0,
          ),
        )
      : round2(BASE_ENERGY * scopeFactor * factoryOpt.factor);
  const demand =
    factoryOpt.value === "all"
      ? round2(
          scopedFactories.reduce(
            (sum, item) => sum + round2(BASE_DEMAND * scopeFactor * item.factor),
            0,
          ),
        )
      : round2(BASE_DEMAND * scopeFactor * factoryOpt.factor);
  const total = round2(energy + demand);

  const mm = monthOpt.value.slice(5, 7);
  const pool = EVENT_POOL[factoryOpt.value] || [];

  return {
    projectLabel: projectOpt.label,
    factoryLabel: factoryOpt.label,
    monthLabel: monthOpt.value,
    kpi: { total, energy, demand },
    attribution: { arbitrage: energy, solar: null },
    basis: BASIS_ROWS,
    // 事件金额按所属工厂份额固定派生，不随“工厂”筛选变化
    events: pool.map((key) => buildEvent(key, scopeFactor, monthOpt.value, mm)),
  };
}
