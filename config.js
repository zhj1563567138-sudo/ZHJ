/**
 * 星图思维实验室 · 6–12岁儿童多维认知潜能探索
 * 商家配置文件（部署上线前只需修改此文件即可完成店铺定制）
 */
window.APP_CONFIG = {
  // 品牌/店铺水印（显示在页脚及保存的高清成长报告海报上）
  brandName: "星图思维实验室 · COGNITIVE LAB",
  xhsHandle: "小红书搜：你的店铺名",

  // 是否开启兑换码（卡密）验证
  // false = 免费直接测（方便预览调试）
  // true  = 需输入有效卡密才能开启（适合小红书/抖音自动发货）
  requireRedeemCode: false,

  // 演示/万能测试码（正式售卖前建议改为 null 或自己的专属后门码）
  demoCode: "STAR888",

  // 卡密校验密钥（须与 admin.html 保持一致，正式售卖前建议改为随机字符串）
  codeSecret: "STARLAB-2026-EDU",

  // 单个卡密在同一设备本地最多可测次数（0 表示不限制）
  maxUsesPerCode: 3,

  // 开启卡密后弹窗中的引导文案
  purchaseTip: "请在店铺购买后，输入自动发货的 8 位探索通行码",
};
