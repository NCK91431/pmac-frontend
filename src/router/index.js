import { createRouter, createWebHistory } from "vue-router";
import request from "@/utils/request";
import { useMembershipStore } from "@/store/membership";

const router = createRouter({
    history: createWebHistory(import.meta.env.BASE_URL),
    routes: [
        {
            path: "/",
            redirect: "home",
        },
        {
            path: "/home",
            name: "home",
            component: () => import("@/pages/Home/Home.vue"),
            meta: {
                showFooter: true,
                breadcrumb: { title: "首页", icon: "bi bi-house" },
            },
        },
        {
            path: "/loadpre",
            name: "loadpre",
            component: () => import("../pages/Load/LoadPre.vue"),
            meta: {
                module: "load",
                breadcrumb: { title: "负荷预测", icon: "bi bi-lightning-charge" },
            },
        },
        {
            path:"/loadpre-history",
            name:"loadpre_history",
            component: () => import("../pages/Load/LoadHistory.vue"),
            meta: {
                breadcrumb: {
                    title: "已建模型",
                    icon: "bi bi-clock-history",
                },
            },
        },
        {
            path: "/login",
            name: "login",
            component: () => import("@/pages/Home/LoginRegister.vue"),
            meta: {
                breadcrumb: { title: "登录", icon: "bi bi-box-arrow-in-right" },
            },
        },
        {
            path: "/modifyuser",
            name: "modifyuser",
            component: () => import("@/pages/Home/ModifyUserInfo.vue"),
            meta: {
                breadcrumb: { title: "用户设置", icon: "bi bi-person-gear" },
            },
        },
        {
            path: "/product_intro",
            name: "product_intro",
            component: () => import("@/pages/Home/ProductIntro/index.vue"),
            meta: {
                breadcrumb: { title: "产品介绍", icon: "bi bi-info-circle" },
            },
        },
        {
            path: "/about_us",
            name: "about_us",
            component: () => import("@/pages/Home/Aboutus.vue"),
            meta: {
                showFooter: true,
                breadcrumb: { title: "关于我们", icon: "bi bi-people" },
            },
        },
        {
            path: "/describe",
            name: "describe",
            component: () => import("@/pages/Home/Describe.vue"),
            meta: {
                showFooter: true,
                breadcrumb: { title: "功能介绍", icon: "bi bi-journal-text" },
            },
        },
        {
            path: "/light",
            name: "light",
            component: () => import("../pages/Light/LightPre.vue"),
            meta: {
                module: "light",
                breadcrumb: { title: "光储定容", icon: "bi bi-sun" },
            },
        },
        {
            path: "/elec",
            name: "elec",
            component: () => import("../pages/Elec/ElecPre.vue"),
            meta: {
                module: "elec",
                breadcrumb: { title: "光伏发电预测", icon: "bi bi-lightning" },
            },
        },
        {
            path: "/loadcompare/:recordId?",
            name: "LoadCompare",
            component: () => import("../pages/Load/HistorySection/LoadCompare.vue"),
            meta: {
                module: "load",
                breadcrumb: {
                    title: "回测分析",
                    icon: "bi bi-graph-up-arrow",
                    parentRouteName: "loadpre",
                    titleFormatter: (route) =>
                        route.params.recordId
                            ? `回测分析 - 记录 ${route.params.recordId}`
                            : "回测分析",
                },
            },
        },
        {
            path: "/eleccompare/:recordId?",
            name: "ElecCompare",
            component: () => import("../pages/Elec/HistorySection/ElecCompare.vue"),
            meta: {
                module: "elec",
                breadcrumb: {
                    title: "回测分析",
                    icon: "bi bi-graph-up-arrow",
                    parentRouteName: "elec",
                    titleFormatter: (route) =>
                        route.params.recordId
                            ? `回测分析 - 记录 ${route.params.recordId}`
                            : "回测分析",
                },
            },
        },
        {
            path: "/elec_example",
            name: "elec_example",
            component: () => import("@/pages/Elec/HistorySection/Example.vue"),
            meta: {
                module: "elec",
                showFooter: true,
                breadcrumb: {
                    title: "光伏发电预测-案例展示",
                    icon: "bi bi-bookmark-check",
                },
            },
        },
        {
            path: "/load_example",
            name: "load_example",
            component: () => import("@/pages/Load/HistorySection/Publicity.vue"),
            meta: {
                module: "load",
                showFooter: true,
                breadcrumb: {
                    title: "负荷预测-案例展示",
                    icon: "bi bi-bookmark-check",
                },
            },
        },
        {
            path: "/light_example",
            name: "light_example",
            component: () => import("@/pages/Light/HistorySection/Example.vue"),
            meta: {
                module: "light",
                showFooter: true,
                breadcrumb: {
                    title: "光储定容-案例展示",
                    icon: "bi bi-bookmark-check",
                },
            },
        },
        {
            path: "/health",
            name: "health",
            component: () => import("@/pages/Health/index.vue"),
            meta: {
                breadcrumb: { title: "资产健康", icon: "bi bi-sun" },
            },
        },
        {
            path: "/product_EGate10",
            name: "product_EGate10",
            component: () => import("@/pages/Products/EGate10.vue"),
            meta: {
                breadcrumb: {
                    title: "EGate10产品详情",
                    icon: "bi bi-sun",
                    parentRouteName: "elec_example",
                },
            },
        },
        {
            path: "/product_BMS",
            name: "product_BMS",
            component: () => import("@/pages/Products/BMS.vue"),
            meta: {
                breadcrumb: {
                    title: "BMS",
                    icon: "bi bi-sun",
                    parentRouteName: "health",
                },
            },
        },
        {
            path: "/product_BMSPLUS",
            name: "product_BMSPLUS",
            component: () => import("@/pages/Products/BMSPLUS.vue"),
            meta: {
                breadcrumb: {
                    title: "被动均衡BMU",
                    icon: "bi bi-sun",
                    parentRouteName: "health",
                },
            },
        },
        {
            path: "/product_BMU",
            name: "product_BMU",
            component: () => import("@/pages/Products/BMU.vue"),
            meta: {
                breadcrumb: {
                    title: "BMU",
                    icon: "bi bi-sun",
                    parentRouteName: "health",
                },
            },
        },
        {
            path: "/membership",
            name: "membership",
            component: () => import("@/pages/Membership/index.vue"),
            meta: {
                breadcrumb: { title: "会员中心", icon: "bi bi-star" },
            },
        },
        {
            path: "/membership/invoices",
            name: "Invoices",
            component: () => import("@/pages/Membership/Invoices.vue"),
            meta: {
                breadcrumb: { title: "记录与发票", icon: "bi bi-receipt" },
            },
        },
        {
            path: "/price-analysis",
            name: "price_analysis",
            component: () => import("@/pages/PriceAnalysis/Page.vue"),
            meta: {
                module: "price_analysis",
                requiresAuth: true,
                requiresMembership: true,
                breadcrumb: { title: "节点电价查询", icon: "bi bi-sun" },
            },
        },
        {
            path: "/price-analysis/settlement",
            name: "PriceAnalysisSettlement",
            component: () => import("@/pages/PriceAnalysis/SettlementPrice/index.vue"),
            meta: {
                module: "trading",
                requiresMembership: true,
                breadcrumb: { title: "结算电价预测与查看", icon: "bi bi-cash-coin", parentRouteName: "price_analysis" },
            },
        },
        {
            path: "/price-analysis/settlement-trend",
            name: "PriceAnalysisSettlementTrend",
            component: () => import("@/pages/PriceAnalysis/SettlementTrend/index.vue"),
            meta: {
                module: "trading",
                requiresMembership: true,
                breadcrumb: { title: "结算电价走势", icon: "bi bi-graph-up-arrow", parentRouteName: "price_analysis" },
            },
        },
        {
            path: "/VirtualPowerPlant",
            name: "VirtualPowerPlant",
            component: () => import("@/pages/VirtualPowerPlantPage/index.vue"),
            meta: {
                breadcrumb: { title: "虚拟电厂介绍", icon: "bi bi-sun" },
            },
        },
        {
            path: "/microgrid",
            name: "MicrogridHome",
            component: () => import("@/pages/MicrogridPage/index.vue"),
            meta: {
                breadcrumb: { title: "微电网", icon: "bi bi-grid-1x2" },
            },
        },
        {
            path: "/microgrid/solution",
            name: "MicrogridSolution",
            component: () => import("@/pages/MicrogridPage/Solution/index.vue"),
            meta: {
                breadcrumb: {
                    title: "解决方案",
                    icon: "bi bi-diagram-3",
                    parentRouteName: "MicrogridHome",
                },
            },
        },
        {
            path: "/microgrid/products",
            name: "MicrogridProducts",
            component: () => import("@/pages/MicrogridPage/Products/index.vue"),
            meta: {
                breadcrumb: {
                    title: "产品与系统",
                    icon: "bi bi-boxes",
                    parentRouteName: "MicrogridHome",
                },
            },
        },
        {
            path: "/microgrid/advantages",
            name: "MicrogridAdvantages",
            component: () => import("@/pages/MicrogridPage/Advantages/index.vue"),
            meta: {
                breadcrumb: {
                    title: "技术优势",
                    icon: "bi bi-cpu",
                    parentRouteName: "MicrogridHome",
                },
            },
        },
        {
            path: "/microgrid/cases",
            name: "MicrogridCases",
            component: () => import("@/pages/MicrogridPage/Cases/index.vue"),
            meta: {
                breadcrumb: {
                    title: "客户案例与成果",
                    icon: "bi bi-bar-chart",
                    parentRouteName: "MicrogridHome",
                },
            },
        },
        {
            path: "/microgrid/pilot",
            name: "MicrogridPilot",
            component: () => import("@/pages/MicrogridPage/Pilot/index.vue"),
            meta: {
                breadcrumb: {
                    title: "试点流程",
                    icon: "bi bi-signpost-split",
                    parentRouteName: "MicrogridHome",
                },
            },
        },
        {
            path: "/microgrid/simulation",
            name: "MicrogridSimulation",
            component: () => import("@/pages/MicrogridPage/Simulation/index.vue"),
            meta: {
                breadcrumb: {
                    title: "收益模拟",
                    icon: "bi bi-calculator",
                    parentRouteName: "MicrogridHome",
                },
            },
        },
        {
            path: "/microgrid/simulation/history",
            name: "MicrogridSimulationHistory",
            component: () => import("@/pages/MicrogridPage/Simulation/History.vue"),
            meta: {
                breadcrumb: {
                    title: "历史测算记录",
                    icon: "bi bi-clock-history",
                    parentRouteName: "MicrogridHome",
                },
            },
        },
        {
            path: "/microgrid/simulation/history/:id",
            name: "MicrogridSimulationHistoryDetail",
            component: () => import("@/pages/MicrogridPage/Simulation/HistoryDetail.vue"),
            meta: {
                breadcrumb: {
                    title: "测算报告详情",
                    icon: "bi bi-file-earmark-bar-graph",
                    parentRouteName: "MicrogridHome",
                },
            },
        },
        {
            path: "/microgrid/revenue-attribution",
            name: "MicrogridRevenueAttribution",
            component: () => import("@/pages/MicrogridPage/RevenueAttribution/index.vue"),
            meta: {
                breadcrumb: {
                    title: "收益归因",
                    icon: "bi bi-pie-chart",
                    parentRouteName: "MicrogridHome",
                },
            },
        },
        {
            path: "/microgrid/diagnosis",
            name: "MicrogridDiagnosis",
            component: () => import("@/pages/MicrogridPage/AutoDiagnosis/index.vue"),
            meta: {
                breadcrumb: {
                    title: "自动诊断",
                    icon: "bi bi-clipboard2-pulse",
                    parentRouteName: "MicrogridHome",
                },
            },
        },
        {
            path: "/microgrid-survey",
            name: "MicrogridSurvey",
            component: () => import("@/pages/MicrogridSurveyPage/index.vue"),
            meta: {
                breadcrumb: { title: "优化试用调查", icon: "bi bi-clipboard2-check" },
            },
        },
        {
            path: "/admin/access-stats",
            name: "AccessStats",
            component: () => import("@/pages/Admin/AccessStats.vue"),
            meta: {
                permission: "admin",
                breadcrumb: { title: "系统管理", icon: "bi bi-gear" },
            },
        },
        {
            path: "/admin/invoices",
            name: "AdminInvoices",
            component: () => import("@/pages/Admin/Invoices.vue"),
            meta: {
                permission: "internal",
                breadcrumb: { title: "发票管理", icon: "bi bi-receipt" },
            },
        },
        {
            path: "/monthly-demand-report",
            name: "MonthlyDemandReport",
            component: () => import("@/AuxiliaryTradingTools/MonthlyDemandReport.vue"),
            meta: {
                module: "trading",
                permission: "internal",
                breadcrumb: { title: "月度需求申报", icon: "bi bi-sun" },
            },
        },
        {
            path: "/retail-contracts",
            name: "RetailContracts",
            component: () => import("@/pages/RetailContractPage/index.vue"),
            meta: {
                module: "trading",
                permission: "internal",
                breadcrumb: { title: "合同列表", icon: "bi bi-file-earmark-text" },
            },
        },
        {
            path: "/retail-contracts/upload",
            name: "RetailContractUpload",
            component: () => import("@/pages/RetailContractPage/Upload.vue"),
            meta: {
                module: "trading",
                permission: "internal",
                breadcrumb: { title: "合同上传", icon: "bi bi-cloud-arrow-up" },
            },
        },
        {
            path: "/daily-demand-report-v2",
            name: "DailyDemandReportV2",
            component: () => import("@/DailyDemandReportV2/index.vue"),
            meta: {
                module: "trading",
                permission: "internal",
                breadcrumb: { title: "日前用电侧申报V2", icon: "bi bi-clock-history" },
            },
        },
        {
            path: "/daily-demand-report-v2/history",
            name: "DailyDemandReportV2History",
            component: () => import("@/DailyDemandReportV2History/index.vue"),
            meta: {
                module: "trading",
                permission: "internal",
                breadcrumb: {
                    title: "历史日前申报查询",
                    icon: "bi bi-clock-history",
                    parentRouteName: "DailyDemandReportV2",
                },
            },
        },
        {
            path: "/daily-profit",
            name: "DailyProfit",
            component: () => import("@/DailyProfitPage/index.vue"),
            meta: {
                module: "trading",
                permission: "internal",
                breadcrumb: {
                    title: "每日收益",
                    icon: "bi bi-graph-up",
                    titleFormatter: (route) => {
                        const date = route.query.date;
                        return date ? `每日收益（${date}日）` : "每日收益";
                    },
                },
            },
        },
        {
            path: "/daily-profit/monthly",
            name: "MonthlyProfit",
            component: () => import("@/DailyProfitPage/MonthlyProfit.vue"),
            meta: {
                module: "trading",
                permission: "internal",
                breadcrumb: {
                    title: "月度收益",
                    icon: "bi bi-graph-up",
                    titleFormatter: () => {
                        const saved = sessionStorage.getItem("monthlyProfit_selectedMonth");
                        if (saved) {
                            const month = saved.split("-")[1];
                            return month ? `月度收益（${parseInt(month)}月）` : "月度收益";
                        }
                        return "月度收益";
                    },
                },
            },
        },
        // {
        //     path: "/daily-demand-report/history",
        //     name: "DailyDemandHistory",
        //     component: () => import("@/AuxiliaryTradingTools/DailyDemandHistory.vue"),
        //     meta: {
        //         module: "trading",
        //         permission: "internal",
        //         breadcrumb: {
        //             title: "日前需求申报历史",
        //             icon: "bi bi-card-heading",
        //             parentRouteName: "DailyDemandReport",
        //         },
        //     },
        // },
        {
            path: "/user-price-config",
            name: "UserPriceConfig",
            component: () => import("@/views/UserPriceConfig.vue"),
            meta: {
                module: "trading",
                permission: "internal",
                breadcrumb: {
                    title: "用户均价配置",
                    icon: "bi bi-settings",
                    parentRouteName: "DailyDemandReportV2",
                },
            },
        },
        {
            path: "/multiday-trading",
            name: "MultiDayTrading",
            component: () => import("@/AuxiliaryTradingTools/MultiDayTrading.vue"),
            meta: {
                module: "trading",
                permission: "internal",
                breadcrumb: { title: "多日交易", icon: "bi bi-sun" },
            },
        },
        {
            path: "/official-spread",
            name: "OfficialSpreadQuery",
            component: () => import("@/OfficialSpreadPage/index.vue"),
            meta: {
                module: "trading",
                permission: "internal",
                breadcrumb: { title: "价差官方统调版查询", icon: "bi bi-journal-check" },
            },
        },
        {
            path: "/retail-customers",
            name: "RetailCustomerList",
            component: () => import("@/pages/RetailCustomerPage/index.vue"),
            meta: {
                module: "trading",
                permission: "internal",
                breadcrumb: { title: "客户列表", icon: "bi bi-people" },
            },
        },
        {
            path: "/retail-customers/upload",
            name: "RetailCustomerUpload",
            component: () => import("@/pages/RetailCustomerPage/Upload.vue"),
            meta: {
                module: "trading",
                permission: "internal",
                breadcrumb: {
                    title: "数据上传",
                    icon: "bi bi-cloud-upload",
                    parentRouteName: "RetailCustomerList",
                },
            },
        },
        {
            path: "/retail-customers/analysis",
            name: "RetailCustomerAnalysis",
            component: () => import("@/pages/RetailCustomerAnalysis/index.vue"),
            meta: {
                module: "trading",
                permission: "internal",
                breadcrumb: {
                    title: "客户用电量分析",
                    icon: "bi bi-graph-up-arrow",
                    parentRouteName: "RetailCustomerList",
                },
            },
        },
        {
            path: "/retail-customers/:id",
            name: "RetailCustomerDetail",
            component: () => import("@/pages/RetailCustomerPage/Detail.vue"),
            meta: {
                module: "trading",
                permission: "internal",
                activeMenu: "/retail-customers",
                breadcrumb: {
                    title: "客户详情",
                    icon: "bi bi-person-lines-fill",
                    parentRouteName: "RetailCustomerList",
                },
            },
        },
        {
            path: "/signing-guidance",
            name: "SigningGuidance",
            component: () => import("@/pages/SigningGuidancePage/index.vue"),
            meta: {
                module: "trading",
                permission: "internal",
                breadcrumb: { title: "签约指导", icon: "bi bi-calendar2-check" },
            },
        },
        {
            path: "/signing-guidance/formulas",
            name: "SigningGuidanceFormulas",
            component: () => import("@/pages/FormulaDocPage/index.vue"),
            meta: {
                module: "trading",
                permission: "internal",
                breadcrumb: { title: "公式说明", icon: "bi bi-journal-text" },
            },
        },
        {
            path: "/market-config",
            name: "MarketConfig",
            component: () => import("@/pages/MarketConfigPage/index.vue"),
            meta: {
                module: "trading",
                permission: "internal",
                breadcrumb: { title: "参数配置", icon: "bi bi-sliders" },
            },
        },
        {
            path: "/annual-trading",
            name: "AnnualTradingAssist",
            component: () => import("@/pages/AnnualTradingPage/index.vue"),
            meta: {
                module: "trading",
                permission: "internal",
                breadcrumb: { title: "年度交易辅助", icon: "bi bi-bar-chart-line" },
            },
        },
        {
            path: "/bond-calculator",
            name: "BondCalculator",
            component: () => import("@/pages/BondCalculatorPage/index.vue"),
            meta: {
                module: "trading",
                permission: "internal",
                breadcrumb: { title: "履约保函测算", icon: "bi bi-shield-check" },
            },
        },
        {
            path: "/signing-guidance/market-curve",
            name: "SigningGuidanceMarketCurve",
            component: () => import("@/pages/MarketCurvePage/index.vue"),
            meta: {
                module: "trading",
                permission: "internal",
                breadcrumb: { title: "市场曲线", icon: "bi bi-graph-up" },
            },
        },
        {
            path: "/signing-guidance/monthly-price",
            name: "SigningGuidanceMonthlyPrice",
            component: () => import("@/pages/MonthlyPricePage/index.vue"),
            meta: {
                module: "trading",
                permission: "internal",
                breadcrumb: { title: "月度电价", icon: "bi bi-bar-chart-line" },
            },
        },
        {
            path: "/signing-guidance/spot-price",
            name: "SigningGuidanceSpotPrice",
            component: () => import("@/pages/SpotPricePage/index.vue"),
            meta: {
                module: "trading",
                permission: "internal",
                breadcrumb: { title: "日前电价", icon: "bi bi-lightning-charge" },
            },
        },
        {
            path: "/microgrid-monitor",
            name: "MicrogridMonitor",
            component: () => import("@/pages/MicrogridMonitorPage/index.vue"),
            meta: {
                module: "microgrid_service",
                permission: "internal",
                breadcrumb: { title: "微电网监控", icon: "bi bi-broadcast-pin" },
            },
        },
        {
            path: "/microgrid-revenue-attribution",
            name: "MicrogridRevenueAttribution",
            component: () => import("@/pages/MicrogridRevenueAttributionPage/index.vue"),
            meta: {
                module: "microgrid_service",
                permission: "internal",
                breadcrumb: { title: "收益归因", icon: "bi bi-graph-up-arrow" },
            },
        },
        {
            path: "/microgrid-revenue-config",
            name: "MicrogridRevenueConfig",
            component: () => import("@/pages/MicrogridRevenueConfigPage/index.vue"),
            meta: {
                module: "microgrid_service",
                permission: "internal",
                breadcrumb: { title: "收益归因配置", icon: "bi bi-sliders" },
            },
        },
        {
            path: "/microgrid-revenue-sync",
            name: "MicrogridRevenueSync",
            component: () => import("@/pages/MicrogridRevenueSyncPage/index.vue"),
            meta: {
                module: "microgrid_service",
                permission: "internal",
                breadcrumb: { title: "实测数据同步", icon: "bi bi-cloud-arrow-down" },
            },
        },
        {
            path: "/microgrid-revenue-price-plan",
            name: "MicrogridRevenuePricePlan",
            component: () => import("@/pages/MicrogridRevenuePricePlanPage/index.vue"),
            meta: {
                module: "microgrid_service",
                permission: "internal",
                breadcrumb: { title: "分时电价方案", icon: "bi bi-cash-coin" },
            },
        },
        {
            path: "/microgrid-park-config",
            name: "MicrogridParkConfig",
            component: () => import("@/pages/MicrogridParkConfigPage/index.vue"),
            meta: {
                module: "microgrid_service",
                permission: "internal",
                breadcrumb: { title: "园区录入", icon: "bi bi-hdd-network" },
            },
        },
    ]
});

const sidebarMenuConfig = {
    home: {
        title: "首页",
        icon: "bi-house-fill",
        route: "/home",
        children: [
            { title: "首页", route: "/home", anchor: "home" },
            { title: "功能介绍", route: "/describe", anchor: "function-intro" },
            { title: "关于我们", route: "/about_us", anchor: "about-us" },
        ]
    },
    load: {
        title: "负荷预测",
        icon: "bi-bar-chart-line",
        children: [
            { title: "案例展示", route: "/load_example" },
            { title: "新建模型", route: "/loadpre" },
            { title: "已建模型", route: "/loadpre-history" },
        ]
    },
    elec: {
        title: "光伏发电预测",
        icon: "bi-sun",
        children: [
            { title: "案例展示", route: "/elec_example" },
            { title: "新建模型", route: "/elec" },
        ]
    },

    price_analysis: {
        title: "电价分析",
        icon: "bi-node-plus",
        route: "/price-analysis",
        vip: true, // 会员专享功能，侧边栏显示 VIP 徽章
        children: [
            { title: "节点电价查询", route: "/price-analysis" },
            { title: "结算电价预测与查看", route: "/price-analysis/settlement" },
            { title: "结算电价走势", route: "/price-analysis/settlement-trend" },
        ]
    },
    light: {
        title: "光储定容测算",
        icon: "bi-battery-charging",
        children: [
            { title: "案例展示", route: "/light_example" },
            { title: "新建测算", route: "/light" },
        ]
    },
    trading: {
        title: "辅助电力交易",
        icon: "bi-graph-up-arrow",
        permission: "internal",
        children: [
            // { title: "日前交易申报", route: "/daily-demand-report" },
            { title: "日前用电侧申报V2", route: "/daily-demand-report-v2" },
            { title: "历史日前申报查询", route: "/daily-demand-report-v2/history" },
            { title: "每日收益", route: "/daily-profit" },
            { title: "月度收益", route: "/daily-profit/monthly" },
            // { title: "历史申报", route: "/daily-demand-report/history" },
            // { title: "收益分析", route: "/daily-demand-report/history/daily-revenue-analysis" },
            { title: "用户均价配置", route: "/user-price-config" },
            { title: "月度需求申报", route: "/monthly-demand-report" },
            { title: "多日交易", route: "/multiday-trading" },
            { title: "价差官方统调版查询", route: "/official-spread" },
            {
                title: "已签约售电客户",
                icon: "bi-file-earmark-text",
                permission: "internal",
                children: [
                    { title: "合同列表", route: "/retail-contracts" },
                    { title: "合同上传", route: "/retail-contracts/upload" },
                ],
            },
            {
                title: "售电用户管理",
                icon: "bi-people",
                permission: "internal",
                children: [
                    { title: "客户列表", route: "/retail-customers" },
                    { title: "数据上传", route: "/retail-customers/upload" },
                    { title: "客户用电量分析", route: "/retail-customers/analysis" },
                ],
            },
            // 在这里放入 27年签约指导
            {
                title: "27年签约指导",
                icon: "bi-calendar2-check",
                permission: "internal",
                children: [
                    { title: "签约指导", route: "/signing-guidance" },
                    { title: "公式说明", route: "/signing-guidance/formulas" },
                    { title: "参数配置", route: "/market-config" },
                    { title: "年度交易辅助", route: "/annual-trading" },
                    { title: "履约保函测算", route: "/bond-calculator" },
                    { title: "日前电价", route: "/signing-guidance/spot-price" },
                    { title: "市场曲线", route: "/signing-guidance/market-curve" },
                    { title: "月度电价", route: "/signing-guidance/monthly-price" },
                ],
            },
        ]
    },
    microgrid_service: {
        title: "微电网服务",
        icon: "bi-broadcast-pin",
        permission: "internal",
        children: [
            { title: "微电网监控", route: "/microgrid-monitor" },
            { title: "园区录入", route: "/microgrid-park-config" },
            { title: "收益归因", route: "/microgrid-revenue-attribution" },
            { title: "收益归因配置", route: "/microgrid-revenue-config" },
            { title: "分时电价方案", route: "/microgrid-revenue-price-plan" },
            { title: "实测数据同步", route: "/microgrid-revenue-sync" },
            { title: "优化试用调查", route: "/microgrid-survey" },
        ]
    },
        membership: {
        title: "会员中心",
        icon: "bi-star",
        route: "/membership",
        children: [
            { title: "会员中心", route: "/membership" },
            { title: "记录与发票", route: "/membership/invoices" },
            { title: "发票管理", route: "/admin/invoices", permission: "internal" },
        ]
    },
    admin: {
        title: "系统管理",
        icon: "bi-gear",
        permission: "admin",
        children: [
            { title: "访问统计", route: "/admin/access-stats" },
        ]
    }
};

router.$sidebarMenuConfig = sidebarMenuConfig;

router.beforeEach(async (to, from, next) => {
    const token = localStorage.getItem("authToken");
    const user = localStorage.getItem("userInfo");
    const userInfo = user ? JSON.parse(user) : null;

    if (to.meta.permission) {
        if (!token || !userInfo) {
            next({ name: "login", query: { redirect: to.fullPath } });
            return;
        }

        if (to.meta.permission === "internal" && userInfo.role !== "internal") {
            // 仅 internal 角色可访问内部页面
            next({ name: "home" });
            return;
        }

        if (to.meta.permission === "admin" && userInfo.role !== "admin") {
            next({ name: "home" });
            return;
        }
    }

    // 需登录路由守卫（如会员中心）
    if (to.meta.requiresAuth) {
        if (!token || !userInfo) {
            next({ name: "login", query: { redirect: to.fullPath } });
            return;
        }
    }

    // 会员权益路由守卫（实时校验，接口失败时放行，靠后端鉴权兜底）
    if (to.meta.requiresMembership) {
        if (!token || !userInfo) {
            next({ name: "login", query: { redirect: to.fullPath } });
            return;
        }

        try {
            const res = await request.get("/api/membership/status");
            const ms = res.data?.membership;
            if (ms?.isMember) {
                // 会员：放行并同步刷新本地缓存
                localStorage.setItem("membershipStatus", JSON.stringify(ms));
                next();
                return;
            }
            // 非会员：清理缓存，放行进入页面并触发会员引导弹窗
            localStorage.removeItem("membershipStatus");
            useMembershipStore().openGate();
            next();
            return;
        } catch (e) {
            // 接口失败（网络/后端异常）：放行，靠后端 403 兜底
            next();
            return;
        }
    }

    next();
});

export default router;
