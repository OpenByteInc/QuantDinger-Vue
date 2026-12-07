const en = {
  chooseModel: 'AI model', systemModel: 'System default', modelsRetry: 'Models unavailable · retry', modelsEmpty: 'No selectable models configured',
  modelRates: 'Credits / 1M tokens · Input {input} · Output {output} · Cache read {read} · Cache write {write}', chargedCredits: 'Charged (credits)',
  receiptTokens: '{count} tokens', receiptCredits: '{count} credits charged', receiptCalls: '{count} model calls', receiptUnknown: 'Usage unavailable', receiptPending: 'Settlement pending', receiptIncomplete: 'Some calls did not return usage. The breakdown includes known tokens only; reserved credits are not charges.',
  errorUnverified: 'Review the model rates and usage contract, then confirm the enabled models before saving.',
  errorRevision: 'Another administrator updated this configuration. Refresh before saving; copy any unsaved edits first.',
  errorChannel: 'Select an enabled channel and save it before discovering models.',
  errorDefaultModel: 'The default model ID must match a model in this channel.',
  errorPricing: 'Use credits per USD greater than zero, a cost multiplier of at least 1, and a fee below 100%.',
  errorRate: 'Rates must be finite, non-negative numbers.',
  errorDiscovery: 'Model discovery failed. Check the saved endpoint, credentials and network connection.',
  statementHelp: 'Browse all recorded model calls by page. Tokens are actual usage; — means unavailable. Unused reserved credits are returned after settlement; charged is the final cost.',
  statementTotal: '{total} calls in total',
  ratesSnapshot: 'Rates used for this call · credits / 1M tokens · revision', state_running: 'Running', state_settled: 'Settled', state_failed: 'Failed · no charge', state_unknown: 'Usage pending', state_released: 'Reservation released',
  reportConfirm: 'Target: {target} · Timeframe: 1D · Typically 30–90 seconds. AI is billed by actual token usage, within the configured task budget.',
  title: 'AI usage & pricing', intro: 'All AI calls use measured tokens. Rates are credits per 1 million tokens; input, output and cache rates are separate.',
  budget: 'Maximum credits per task', attempts: 'Maximum calls per task',
  creditLedger: 'Credit transactions', missingPrice: 'Needs a rate', sourceCost: 'Cost USD {value} / 1M',
  discoveryHelp: 'Discovery fills available prices and token limits. Credits / 1M = channel USD cost / 1M × credits per USD × your multiplier ÷ (1 − fee). Missing values remain blank; existing rates are preserved. Changing the multiplier does not reprice saved models: use the calculator to apply new rates, then save.',
  discoveryResult: '{count} candidates loaded; {incomplete} need missing prices or limits. Review before enabling and saving.',
  truncated: 'The channel returned a partial list; add any missing model manually.',
  retry: 'Reload configuration', saveScope: 'Save the settings on this tab to publish AI billing rates. Other system settings are saved separately.',
  channels: 'Channels & models', usage: 'Usage statements', calculator: 'Margin calculator',
  save: 'Save AI billing', refresh: 'Refresh', import: 'Import existing connections', addChannel: 'Add channel', remove: 'Remove',
  channelId: 'Channel ID', provider: 'Provider', url: 'API base URL', key: 'API key (leave blank to keep)', keyEnv: 'Key environment reference',
  selected: 'Use this channel', enabled: 'Enabled', defaultModel: 'Default model ID', addModel: 'Add model', discover: 'Discover models',
  model: 'Model ID', input: 'Input', output: 'Output', cache_read: 'Cache read', cache_write: 'Cache write', maxInput: 'Input limit', maxOutput: 'Output limit',
  verified: 'Billing reviewed', verifiedHelp: 'Review all four rates and token limits before enabling. Blank means unknown, not free; enter zero only for an intentionally free bucket. Discovery does not enable models or overwrite existing prices.',
  creditsUsd: 'Effective credits sold per USD (include discounts and bonuses)', markup: 'Cost multiplier', fee: 'Payment fee %', cost: 'Your channel cost · USD / 1M tokens',
  calculate: 'Calculate suggested rates', result: 'Suggested credits / 1M tokens', marginHelp: 'Uses the administrator’s multiplier and credit conversion above. Gross margin before payment fees = (multiplier − 1) ÷ multiplier. Use actual channel costs; this is not net profit.',
  apply: 'Apply to selected model', channel: 'Channel', state: 'State', charged: 'Charged', quoted: 'Measured value', reserved: 'Reserved', user: 'User', time: 'Time',
  reconcile: 'Release stale holds', recoveryHelp: 'Unknown usage is never estimated for billing. Holds older than 30 minutes are released; late results cannot debit again.',
  noData: 'No records', failed: 'Operation failed. Check the configuration and try again.', saved: 'Configuration saved',
  perToken: 'Billed by actual tokens', details: 'AI usage details', authority: 'Global billing must also be enabled. Save channels before discovery. Existing API keys are never displayed.',
  pending: 'Pending verification', calculated: 'Calculated', free: 'No AI debit',
  ai_hold: 'AI reserved credits', ai_release: 'AI unused credits released'
}
const zh = {
  chooseModel: 'AI 模型', systemModel: '系统默认', modelsRetry: '模型加载失败 · 重试', modelsEmpty: '管理员尚未配置可选模型',
  modelRates: '积分 / 百万 Token · 输入 {input} · 输出 {output} · 缓存读取 {read} · 缓存写入 {write}', chargedCredits: '实际扣款（积分）',
  receiptTokens: '{count} Token', receiptCredits: '实际扣除 {count} 积分', receiptCalls: '共 {count} 次模型调用', receiptUnknown: '用量暂不可得', receiptPending: '部分调用待结算', receiptIncomplete: '部分调用未返回用量，明细仅包含已知 Token；预留积分不计为实际扣费。',
  errorUnverified: '请核对模型费率和用量返回规则，将启用的模型标记为“已确认计费”后保存。',
  errorRevision: '配置已被其他管理员更新。请先保留未保存的修改，再刷新后保存。',
  errorChannel: '请选择并启用渠道；获取候选模型前请先保存渠道。',
  errorDefaultModel: '默认模型 ID 必须与当前渠道中的一个模型完全一致。',
  errorPricing: '每美元积分须大于 0，成本倍数须至少为 1，支付手续费须低于 100%。',
  errorRate: '费率必须为有限的非负数。',
  errorDiscovery: '获取模型失败，请检查已保存的端点、密钥和网络连接。',
  statementHelp: '可翻页查看全部已记录的模型调用。Token 为真实用量，— 表示暂不可得。预留额度结算后退还未用部分，实际扣款为最终费用。',
  statementTotal: '共 {total} 条记录',
  ratesSnapshot: '本次调用费率 · 积分 / 百万 Token · 版本', state_running: '处理中', state_settled: '已结算', state_failed: '失败 · 不扣费', state_unknown: '用量待确认', state_released: '预留已释放',
  reportConfirm: '标的：{target} · 周期：1D · 通常需要 30–90 秒。AI 按实际 Token 用量计费，不超过所配置的单次任务额度。',
  title: 'AI 用量与计费', intro: '所有 AI 调用按真实 Token 计费。统一以“积分 / 百万 Token”配置，输入、输出和缓存分别定价。',
  budget: '单次任务积分上限', attempts: '单次任务最多调用次数',
  creditLedger: '积分记录', missingPrice: '待补充费率', sourceCost: '成本 {value} 美元 / 百万',
  discoveryHelp: '获取候选模型时自动填入可用价格和 Token 限制。积分 / 百万 Token = 渠道每百万 Token 美元成本 × 每美元积分 × 管理员设置的倍数 ÷（1 − 手续费）。缺失数据留空，已有费率保留。修改倍数不会重定价已保存模型，请用利润测算应用新费率后保存。',
  discoveryResult: '已获取 {count} 个候选模型，其中 {incomplete} 个需补全费率或限制。请核对后启用并保存。',
  truncated: '渠道返回的列表不完整，缺少的模型可手动添加。',
  retry: '重新加载配置', saveScope: '保存本页配置后，AI 计费费率才会生效；其他系统设置独立保存。',
  channels: '渠道与模型', usage: '用量账单', calculator: '利润测算',
  save: '保存 AI 计费', refresh: '刷新', import: '导入现有连接', addChannel: '新增渠道', remove: '移除',
  channelId: '渠道标识', provider: '接入类型', url: 'API 地址', key: 'API 密钥（留空保留原值）', keyEnv: '密钥环境变量',
  selected: '使用此渠道', enabled: '启用', defaultModel: '默认模型 ID', addModel: '新增模型', discover: '获取候选模型',
  model: '模型 ID', input: '输入', output: '输出', cache_read: '缓存读取', cache_write: '缓存写入', maxInput: '输入上限', maxOutput: '输出上限',
  verified: '已确认计费', verifiedHelp: '启用前请核对四项费率和 Token 限制。留空表示未知，不代表免费；确实免收的项目请明确填 0。获取候选模型不会自动启用，也不会覆盖已有价格。',
  creditsUsd: '每美元实际售出积分（计入折扣和赠送）', markup: '成本售价倍数', fee: '支付手续费 %', cost: '该渠道采购价 · 美元 / 百万 Token',
  calculate: '计算建议费率', result: '建议积分 / 百万 Token', marginHelp: '使用上方管理员设置的加价倍数和积分换算比例。未计支付手续费时，毛利率 =（倍数 − 1）÷ 倍数。请填写该渠道的实际成本；毛利不等于净利润。',
  apply: '应用到所选模型', channel: '渠道', state: '状态', charged: '实际扣款', quoted: '用量计价', reserved: '预留额度', user: '用户', time: '时间',
  reconcile: '释放超时预留', recoveryHelp: '缺少真实用量不按估算收费。超过 30 分钟的未决额度将释放；迟到结果不会再次扣款。',
  noData: '暂无记录', failed: '操作失败，请检查配置后重试。', saved: '配置已保存',
  perToken: '按真实 Token 用量计费', details: 'AI 用量明细', authority: '正式扣费还需开启系统总计费开关。获取候选模型前请先保存渠道。已有密钥不会回显。',
  pending: '待核对', calculated: '已计算', free: '不扣 AI 积分', ai_hold: 'AI 积分预留', ai_release: 'AI 未用积分返还'
}
const flatten = values => Object.fromEntries(Object.entries(values).map(([key, value]) => [`aiToken.${key}`, value]))
const tw = {
  chooseModel: 'AI 模型', systemModel: '系統預設', modelsRetry: '模型載入失敗 · 重試', modelsEmpty: '管理員尚未設定可選模型',
  modelRates: '積分 / 百萬 Token · 輸入 {input} · 輸出 {output} · 快取讀取 {read} · 快取寫入 {write}', chargedCredits: '實際扣款（積分）',
  ...zh,
  receiptTokens: '{count} Token', receiptCredits: '實際扣除 {count} 積分', receiptCalls: '共 {count} 次模型呼叫', receiptUnknown: '用量暫不可得', receiptPending: '部分呼叫待結算', receiptIncomplete: '部分呼叫未回傳用量，明細僅包含已知 Token；預留積分不計為實際扣費。',
  errorUnverified: '請核對模型費率與用量回傳規則，將啟用的模型標記為「已確認計費」後儲存。',
  errorRevision: '設定已被其他管理員更新。請先保留尚未儲存的修改，再重新整理後儲存。',
  errorChannel: '請選擇並啟用渠道；取得候選模型前請先儲存渠道。',
  errorDefaultModel: '預設模型 ID 必須與目前渠道中的一個模型完全一致。',
  errorPricing: '每美元積分須大於 0，成本倍數須至少為 1，支付手續費須低於 100%。',
  errorRate: '費率必須為有限的非負數。',
  errorDiscovery: '取得模型失敗，請檢查已儲存的端點、金鑰和網路連線。',
  title: 'AI 用量與計費', intro: '所有 AI 呼叫依真實 Token 計費。統一以「積分 / 百萬 Token」設定，輸入、輸出與快取分別定價。',
  reportConfirm: '標的：{target} · 週期：1D · 通常需要 30–90 秒。AI 依實際 Token 用量計費，不超過所設定的單次任務額度。',
  statementHelp: '可翻頁查看全部已記錄的模型呼叫。Token 為真實用量，— 表示暫時無法取得。預留額度結算後退還未使用部分，實際扣款為最終費用。',
  statementTotal: '共 {total} 筆紀錄',
  ratesSnapshot: '本次呼叫費率 · 積分 / 百萬 Token · 版本', state_running: '處理中', state_settled: '已結算', state_failed: '失敗 · 不扣費', state_unknown: '用量待確認', state_released: '預留已釋放',
  budget: '單次任務積分上限', attempts: '單次任務最多呼叫次數',
  creditLedger: '積分紀錄', missingPrice: '待補充費率', sourceCost: '成本 {value} 美元 / 百萬',
  discoveryHelp: '取得候選模型時自動填入可用價格與 Token 限制。積分 / 百萬 Token = 渠道每百萬 Token 美元成本 × 每美元積分 × 管理員設定的倍數 ÷（1 − 手續費）。缺少資料留空，既有費率保留。修改倍數不會重新定價已儲存模型，請用利潤試算套用新費率後儲存。',
  discoveryResult: '已取得 {count} 個候選模型，其中 {incomplete} 個需補齊費率或限制。請核對後啟用並儲存。',
  truncated: '渠道回傳的清單不完整，缺少的模型可手動新增。',
  retry: '重新載入設定', saveScope: '儲存本頁設定後，AI 計費費率才會生效；其他系統設定獨立儲存。',
  channels: '渠道與模型', usage: '用量帳單', calculator: '利潤試算',
  save: '儲存 AI 計費', refresh: '重新整理', import: '匯入現有連線', addChannel: '新增渠道', remove: '移除',
  channelId: '渠道識別碼', provider: '接入類型', url: 'API 位址', key: 'API 金鑰（留空保留原值）', keyEnv: '金鑰環境變數',
  selected: '使用此渠道', enabled: '啟用', defaultModel: '預設模型 ID', addModel: '新增模型', discover: '取得候選模型',
  model: '模型 ID', input: '輸入', output: '輸出', cache_read: '快取讀取', cache_write: '快取寫入', maxInput: '輸入上限', maxOutput: '輸出上限',
  verified: '已確認計費', verifiedHelp: '啟用前請核對四項費率與 Token 限制。留空表示未知，不代表免費；確實免收的項目請明確填 0。取得候選模型不會自動啟用，也不會覆蓋既有價格。',
  creditsUsd: '每美元實際售出積分（計入折扣與贈送）', markup: '成本售價倍數', fee: '支付手續費 %', cost: '該渠道採購價 · 美元 / 百萬 Token',
  calculate: '計算建議費率', result: '建議積分 / 百萬 Token', marginHelp: '使用上方管理員設定的加價倍數與積分換算比例。未計支付手續費時，毛利率 =（倍數 − 1）÷ 倍數。請填寫該渠道的實際成本；毛利不等於淨利。',
  apply: '套用至所選模型', state: '狀態', charged: '實際扣款', quoted: '用量計價', reserved: '預留額度', user: '使用者', time: '時間',
  reconcile: '釋放逾時預留', recoveryHelp: '缺少真實用量不依估算收費。超過 30 分鐘的未決額度將釋放；遲到結果不會再次扣款。',
  noData: '暫無紀錄', failed: '操作失敗，請檢查設定後重試。', saved: '設定已儲存', perToken: '依真實 Token 用量計費', details: 'AI 用量明細',
  authority: '正式扣費還需開啟系統總計費開關。取得候選模型前請先儲存渠道。既有金鑰不會回顯。',
  pending: '待核對', calculated: '已計算', free: '不扣 AI 積分', ai_hold: 'AI 積分預留', ai_release: 'AI 未用積分退還'
}
Object.assign(en, {
  ensembleHelp: 'Optional voting for analysis tasks without an explicit user model choice. Calls multiple models and increases cost. A user-selected model always runs alone.',
  title: 'AI models & billing',
  routingHelp: 'Configure connections and available models here. Users choose a model for each task; tasks without a choice use the channel default. Turning billing off does not change model routing.',
  pricingTab: 'Pricing & budgets', advancedTab: 'Advanced behavior',
  defaultModel: 'Default model', defaultHelp: 'Used when no model is selected, including background tasks. Only enabled, billing-reviewed models can be selected.',
  billingStatus: 'System billing', billingOn: 'On', billingOff: 'Off · no credit debit',
  connectionAdvanced: 'Advanced connection settings',
  advancedHelp: 'Optional decision filtering, sampling and analysis behavior. Model choice and output limits are managed only under Channels & models. Save these parameters with Save settings below.',
  samplingHelp: 'Sampling temperature for code generation, not a model override. Some models only support a fixed temperature.',
  save: 'Save models & pricing', saveScope: 'This saves Channels & models and Pricing & budgets together. Advanced behavior has its own Save settings action.',
  authority: 'Save connections before discovering models. Prices use the conversion and multiplier in Pricing & budgets. The billing switch is managed in Product features; credentials are never displayed.'
})
Object.assign(zh, {
  ensembleHelp: '仅在用户未明确选择模型时，可为分析任务启用多模型投票，会增加调用和费用。用户选定模型后只使用该模型，不额外投票。',
  title: 'AI 模型与计费',
  routingHelp: '统一管理接入渠道和可选模型。用户每次任务可选择模型，未选择时使用渠道默认模型。关闭计费只停止扣积分，不改变模型连接。',
  pricingTab: '价格与预算', advancedTab: '高级行为',
  defaultModel: '默认模型', defaultHelp: '用户未选模型及后台任务使用此模型；仅可选择已启用、已确认计费的模型。',
  billingStatus: '系统计费', billingOn: '已开启', billingOff: '已关闭 · 不扣积分',
  connectionAdvanced: '高级连接设置',
  advancedHelp: '可选的决策过滤、采样和分析行为。模型选择与输出上限仅在「渠道与模型」管理；此处参数使用下方「保存设置」单独保存。',
  samplingHelp: '代码生成的采样温度，不覆盖用户选择的模型；部分模型仅支持固定温度。',
  save: '保存模型与价格', saveScope: '同时保存「渠道与模型」和「价格与预算」的修改；「高级行为」使用下方「保存设置」单独保存。',
  authority: '获取候选模型前请先保存渠道。价格采用「价格与预算」中的换算比例和倍数。总计费开关在「产品功能开关」管理，已有密钥不会回显。'
})
Object.assign(tw, {
  ensembleHelp: '僅在使用者未明確選擇模型時，可為分析任務啟用多模型投票，會增加呼叫與費用。使用者選定模型後僅使用該模型，不額外投票。',
  title: 'AI 模型與計費',
  routingHelp: '統一管理接入渠道與可選模型。使用者每次任務可選擇模型，未選擇時使用渠道預設模型。關閉計費僅停止扣積分，不改變模型連線。',
  pricingTab: '價格與預算', advancedTab: '進階行為',
  defaultModel: '預設模型', defaultHelp: '使用者未選模型及背景任務使用此模型；僅可選擇已啟用、已確認計費的模型。',
  billingStatus: '系統計費', billingOn: '已開啟', billingOff: '已關閉 · 不扣積分',
  connectionAdvanced: '進階連線設定',
  advancedHelp: '可選的決策過濾、取樣與分析行為。模型選擇與輸出上限僅在「渠道與模型」管理；此處參數使用下方「儲存設定」單獨儲存。',
  samplingHelp: '程式碼生成的取樣溫度，不覆蓋使用者選擇的模型；部分模型僅支援固定溫度。',
  save: '儲存模型與價格', saveScope: '同時儲存「渠道與模型」和「價格與預算」的修改；「進階行為」使用下方「儲存設定」單獨儲存。',
  authority: '取得候選模型前請先儲存渠道。價格採用「價格與預算」中的換算比例與倍數。總計費開關在「產品功能開關」管理，既有金鑰不會回顯。'
})
Object.assign(en, {
  pricingTab: 'Billing rules',
  noPriceChanges: 'These model prices already match the current rules. No update is needed.',
  safetyLimits: 'Advanced · budget limits & payment fees',
  safetyHelp: 'Limits prevent runaway task costs; they are not the amount charged. Keep these unchanged unless needed.',
  discoveryHelp: 'Rates = provider cost per million tokens × credits per USD × markup ÷ (1 − payment fee). Changing these rules does not overwrite existing model rates.',
  previewPrices: 'Preview model prices',
  previewHelp: 'Uses stored costs for enabled models in enabled channels. Review old → new rates (credits / million tokens), select models to update, apply, then save. Refresh candidate models first if provider costs have changed.',
  skippedPrices: '{count} models skipped: incomplete cost data. Their rates will remain unchanged.',
  noPricedModels: 'No eligible models. Enable a model and fetch its complete cost data in Channels & models first.',
  applyPrice: 'Update', applyPreview: 'Apply selected prices', cancelPreview: 'Close preview',
  previewStale: 'Configuration changed. Generate a new preview before applying prices.',
  pricesApplied: 'Selected prices applied to this form. Save models & pricing to publish.',
  adminUsageTab: 'AI usage & charges', adminUsageHelp: 'AI usage and final charges across all users. Personal usage remains available in My profile.',
  exceptionTools: 'Exception handling', recoveryConfirm: 'Release unresolved holds older than 30 minutes? Late results will not be charged.', recoveryDone: 'Expired holds processed.',
  saveScope: 'Saves Channels & models and Billing rules together. Advanced behavior is saved separately with Save settings.',
  authority: 'Save connections before discovering models. Pricing uses Billing rules. The billing switch is in Product features; credentials are never displayed.'
})
Object.assign(zh, {
  pricingTab: '计费规则',
  noPriceChanges: '这些模型的价格已符合当前规则，无需重复调价。',
  safetyLimits: '高级 · 预算保护与支付手续费',
  safetyHelp: '限制单次任务的最大消耗，防止异常循环；不是实际扣款金额，通常无需修改。',
  discoveryHelp: '费率 = 渠道每百万 Token 美元成本 × 每美元积分 × 售价倍数 ÷（1 − 手续费）。修改规则不会直接覆盖已有模型价格。',
  previewPrices: '预览模型调价',
  previewHelp: '读取已启用渠道中已启用模型的成本，预览旧价 → 新价（积分 / 百万 Token）。勾选要调价的模型，应用后再保存。渠道成本有变化时，请先重新获取候选模型。',
  skippedPrices: '{count} 个模型成本不完整，已跳过并保留原价。',
  noPricedModels: '暂无可调价模型，请先在「渠道与模型」启用模型并获取完整成本。',
  applyPrice: '调价', applyPreview: '应用所选价格', cancelPreview: '关闭预览',
  previewStale: '配置已变化，请重新预览后再应用价格。',
  pricesApplied: '所选价格已填入表单，点击「保存模型与价格」后生效。',
  adminUsageTab: 'AI 用量账单', adminUsageHelp: '查看所有用户的 AI 用量与实际扣款。用户自己的明细仍在「个人中心」。',
  exceptionTools: '异常处理', recoveryConfirm: '确认释放超过 30 分钟的未决预留？迟到的结果将不再扣费。', recoveryDone: '超时预留已处理。',
  saveScope: '同时保存「渠道与模型」和「计费规则」；「高级行为」使用下方「保存设置」单独保存。',
  authority: '获取候选模型前请先保存渠道。定价采用「计费规则」，总计费开关在「产品功能开关」管理，已有密钥不会回显。'
})
Object.assign(tw, {
  pricingTab: '計費規則',
  noPriceChanges: '這些模型的價格已符合目前規則，無需重複調價。',
  safetyLimits: '進階 · 預算保護與支付手續費',
  safetyHelp: '限制單次任務的最大消耗，防止異常循環；不是實際扣款金額，通常無需修改。',
  discoveryHelp: '費率 = 渠道每百萬 Token 美元成本 × 每美元積分 × 售價倍數 ÷（1 − 手續費）。修改規則不會直接覆蓋既有模型價格。',
  previewPrices: '預覽模型調價',
  previewHelp: '讀取已啟用渠道中已啟用模型的成本，預覽舊價 → 新價（積分 / 百萬 Token）。勾選要調價的模型，套用後再儲存。渠道成本有變化時，請先重新取得候選模型。',
  skippedPrices: '{count} 個模型成本不完整，已跳過並保留原價。',
  noPricedModels: '暫無可調價模型，請先在「渠道與模型」啟用模型並取得完整成本。',
  applyPrice: '調價', applyPreview: '套用所選價格', cancelPreview: '關閉預覽',
  previewStale: '設定已變更，請重新預覽後再套用價格。',
  pricesApplied: '所選價格已填入表單，點擊「儲存模型與價格」後生效。',
  adminUsageTab: 'AI 用量帳單', adminUsageHelp: '查看所有使用者的 AI 用量與實際扣款。使用者自己的明細仍在「個人中心」。',
  exceptionTools: '異常處理', recoveryConfirm: '確認釋放超過 30 分鐘的未決預留？遲到的結果將不再扣費。', recoveryDone: '逾時預留已處理。',
  saveScope: '同時儲存「渠道與模型」和「計費規則」；「進階行為」使用下方「儲存設定」單獨儲存。',
  authority: '取得候選模型前請先儲存渠道。定價採用「計費規則」，總計費開關在「產品功能開關」管理，既有金鑰不會回顯。'
})
Object.assign(en, {
  connectionTitle: '1. Connect a provider', connectionHelp: 'Choose a provider, then enter its API address and key. Existing connections are loaded automatically. Browsing a provider does not activate it.',
  provider: 'Provider', chooseProvider: 'Choose a provider', connectionName: 'Connection', customProvider: 'Custom / OpenAI-compatible',
  keyRetained: 'Saved · leave blank to keep the existing key', keyPlaceholder: 'Enter an API key',
  envConnectionHelp: 'An existing server key reference is loaded. Leave blank to use it if configured; otherwise enter a key.',
  presetsFailed: 'Could not load provider defaults. Saved connections are still available; retry Refresh or enter connection details manually.',
  addConnection: 'Add another connection for this provider', removeConnectionConfirm: 'Remove this connection and its models from the form? Save to apply.',
  modelsTitle: '2. Choose models', modelsHelp: 'Configure the models users can choose, their rates and the default model. Review rates before enabling a model.',
  channelSelected: 'Selected channel', useChannel: 'Use this channel', channelSaveHelp: 'This action enables and selects the connection. Changes take effect only after saving.', channelSetupHelp: 'Configure an enabled, billing-verified default model below before selecting this connection.',
  markupDefaultHelp: 'New installations default to 1× (no markup). Only an administrator can change and save this value.',
  modelCount: '{count} models', chooseModel: 'Choose an enabled, verified model',
  noModelsYet: 'No models yet. Save the connection, then fetch candidate models or add a model manually.',
  saveBeforeDiscovery: 'Save models & pricing below before fetching models. This connection is new or its credentials / address have changed.'
})
Object.assign(zh, {
  connectionTitle: '1. 连接渠道商', connectionHelp: '先选择渠道商，再填写 API 地址和密钥。已有连接自动带出，切换查看不会改变当前使用渠道。',
  provider: '渠道商', chooseProvider: '请选择渠道商', connectionName: '渠道连接', customProvider: '自定义 / OpenAI 兼容',
  keyRetained: '已保存，留空保留原密钥', keyPlaceholder: '填写 API Key',
  envConnectionHelp: '已带出服务器密钥引用。如已配置可留空使用，否则请填写密钥。',
  presetsFailed: '渠道默认信息加载失败，已有连接仍可编辑；可点击刷新重试，或手动填写连接信息。',
  addConnection: '添加该渠道商的另一条连接', removeConnectionConfirm: '从表单移除此连接及其模型？保存后生效。',
  modelsTitle: '2. 选择具体模型', modelsHelp: '设置用户可选的模型、费率和默认模型。核对费率后，再启用模型。',
  channelSelected: '已选为使用渠道', useChannel: '使用此渠道', channelSaveHelp: '此操作同时启用并选用连接，点击下方保存后才生效。', channelSetupHelp: '请先在下方配置默认模型，启用模型并确认计费后即可使用。',
  markupDefaultHelp: '新部署默认 1 倍（不加价），只有管理员修改并保存后才会改变。',
  modelCount: '{count} 个模型', chooseModel: '请选择已启用并核实用量的模型',
  noModelsYet: '暂无模型。保存连接后获取候选模型，或手动添加模型。',
  saveBeforeDiscovery: '连接尚未保存，或密钥 / 地址已修改。请先点击下方「保存模型与价格」，再获取候选模型。'
})
Object.assign(tw, {
  connectionTitle: '1. 連接渠道商', connectionHelp: '先選擇渠道商，再填寫 API 位址和金鑰。既有連接自動帶出，切換查看不會改變目前使用渠道。',
  provider: '渠道商', chooseProvider: '請選擇渠道商', connectionName: '渠道連接', customProvider: '自訂 / OpenAI 相容',
  keyRetained: '已儲存，留空保留原金鑰', keyPlaceholder: '填寫 API Key',
  envConnectionHelp: '已帶出伺服器金鑰引用。如已設定可留空使用，否則請填寫金鑰。',
  presetsFailed: '渠道預設資訊載入失敗，既有連接仍可編輯；可點擊重新整理重試，或手動填寫連接資訊。',
  addConnection: '新增此渠道商的另一條連接', removeConnectionConfirm: '從表單移除此連接及其模型？儲存後生效。',
  modelsTitle: '2. 選擇具體模型', modelsHelp: '設定使用者可選的模型、費率和預設模型。核對費率後，再啟用模型。',
  channelSelected: '已選為使用渠道', useChannel: '使用此渠道', channelSaveHelp: '此操作同時啟用並選用連接，點擊下方儲存後才生效。', channelSetupHelp: '請先在下方設定預設模型，啟用模型並確認計費後即可使用。',
  markupDefaultHelp: '新部署預設 1 倍（不加價），只有管理員修改並儲存後才會改變。',
  modelCount: '{count} 個模型', chooseModel: '請選擇已啟用並核實用量的模型',
  noModelsYet: '暫無模型。儲存連接後取得候選模型，或手動新增模型。',
  saveBeforeDiscovery: '連接尚未儲存，或金鑰 / 位址已修改。請先點擊下方「儲存模型與價格」，再取得候選模型。'
})
Object.assign(en, {
  saveConnection: 'Save connection', connectionSaved: 'Connection saved', connectionUnsaved: 'Connection not saved',
  connectionSavedHelp: 'Connection saved. You can now fetch candidate models; this does not verify connectivity.',
  saveBeforeDiscovery: 'Save connection in step 1 before fetching models. Its address or key has not been saved yet.',
  connectionHelp: 'Choose a provider and enter its API address and key, then save the connection here. This does not save model edits or switch the active channel.',
  saveModels: 'Save these models', modelsSaved: 'Models saved.',
  modelsSaveHelp: 'Saves all models, rates and the default model for this connection, including rows hidden by filters. Connection details and billing rules are saved separately.',
  channelSaveHelp: 'Select this connection, then click Save these models in step 2 to activate it.',
  searchModels: 'Search models', searchModelsHint: 'Search model ID, e.g. deepseek, claude, gpt', filterStatus: 'Model status',
  filter_all: 'All models', filter_enabled: 'Enabled', filter_disabled: 'Not enabled', filter_unverified: 'Billing not confirmed', filter_incomplete: 'Missing rates or limits',
  filteredCount: '{count} matches / {total} models · {enabled} enabled', clearFilters: 'Clear filters', noModelMatches: 'No matching models. Try another keyword or clear the filters.',
  save: 'Save billing rules & price updates', saveScope: 'Saves billing rules and price changes applied from the preview only. Save connections and model selection in their own sections.',
  pricesApplied: 'Selected prices applied to the form. Save billing rules & price updates to publish.',
  removeConnectionConfirm: 'Remove this connection and its models from the saved configuration? This does not delete usage history.'
})
Object.assign(zh, {
  saveConnection: '保存连接', connectionSaved: '连接已保存', connectionUnsaved: '连接待保存',
  connectionSavedHelp: '连接已保存，可以获取候选模型；保存不代表连接验证成功。',
  saveBeforeDiscovery: '请先点击第 1 步的「保存连接」，再获取候选模型。当前地址或密钥尚未保存。',
  connectionHelp: '选择渠道商、填写 API 地址和密钥后，在这里保存连接。不保存模型修改，也不会切换当前使用渠道。',
  saveModels: '保存当前渠道模型', modelsSaved: '模型配置已保存。',
  modelsSaveHelp: '保存当前渠道全部模型的费率、启用状态和默认模型，包括被筛选隐藏的行。连接信息与计费规则分别保存。',
  channelSaveHelp: '选用后，点击第 2 步「保存当前渠道模型」才会切换使用渠道。',
  searchModels: '搜索模型', searchModelsHint: '输入模型名称，如 deepseek、claude、gpt', filterStatus: '模型状态',
  filter_all: '全部模型', filter_enabled: '已启用', filter_disabled: '未启用', filter_unverified: '待确认计费', filter_incomplete: '待补全费率或限制',
  filteredCount: '匹配 {count} / 共 {total} 个模型 · 已启用 {enabled} 个', clearFilters: '清除筛选', noModelMatches: '没有匹配的模型，请更换关键词或清除筛选。',
  save: '保存计费规则与调价', saveScope: '仅保存计费规则，以及从调价预览中应用的价格。连接信息和模型启用配置请在各自区域保存。',
  pricesApplied: '所选价格已填入表单，点击「保存计费规则与调价」后生效。',
  removeConnectionConfirm: '确认从已保存配置中移除此连接及其模型？不会删除历史用量账单。'
})
Object.assign(tw, {
  saveConnection: '儲存連接', connectionSaved: '連接已儲存', connectionUnsaved: '連接待儲存',
  connectionSavedHelp: '連接已儲存，可以取得候選模型；儲存不代表連接驗證成功。',
  saveBeforeDiscovery: '請先點擊第 1 步的「儲存連接」，再取得候選模型。目前位址或金鑰尚未儲存。',
  connectionHelp: '選擇渠道商、填寫 API 位址和金鑰後，在這裡儲存連接。不儲存模型修改，也不會切換目前使用渠道。',
  saveModels: '儲存目前渠道模型', modelsSaved: '模型設定已儲存。',
  modelsSaveHelp: '儲存目前渠道全部模型的費率、啟用狀態和預設模型，包括被篩選隱藏的列。連接資訊與計費規則分別儲存。',
  channelSaveHelp: '選用後，點擊第 2 步「儲存目前渠道模型」才會切換使用渠道。',
  searchModels: '搜尋模型', searchModelsHint: '輸入模型名稱，如 deepseek、claude、gpt', filterStatus: '模型狀態',
  filter_all: '全部模型', filter_enabled: '已啟用', filter_disabled: '未啟用', filter_unverified: '待確認計費', filter_incomplete: '待補全費率或限制',
  filteredCount: '符合 {count} / 共 {total} 個模型 · 已啟用 {enabled} 個', clearFilters: '清除篩選', noModelMatches: '沒有符合的模型，請更換關鍵字或清除篩選。',
  save: '儲存計費規則與調價', saveScope: '僅儲存計費規則，以及從調價預覽中套用的價格。連接資訊和模型啟用設定請在各自區域儲存。',
  pricesApplied: '所選價格已填入表單，點擊「儲存計費規則與調價」後生效。',
  removeConnectionConfirm: '確認從已儲存設定中移除此連接及其模型？不會刪除歷史用量帳單。'
})
Object.assign(en, {
  sourceCost: '{value} USD/M', discover: 'Fetch model list', modelWorkflow: 'Fetch models → search & enable → save models',
  rateLegend: 'Credits / 1M tokens', rateLegendHelp: 'Inputs are selling rates in credits per million tokens. USD/M below each input is the provider cost in US dollars per million tokens. Missing costs are unknown, not free.',
  verifyShort: 'Check rates before enabling',
  errorDiscoveryKey: 'This endpoint requires an API key. Enter the key for this provider in step 1, save the connection, then retry.',
  errorDiscoveryAuth: 'The provider rejected this API key (401). Check its validity and provider, save the connection, then retry.',
  errorDiscoveryForbidden: 'Access denied (403). Check key permissions and provider region restrictions.',
  errorDiscoveryUnsupported: 'The model-list endpoint returned 404/405. Check the API base URL or add models manually.',
  errorDiscoveryRateLimit: 'The provider is rate limiting requests (429). Retry later.',
  errorDiscoveryUnavailable: 'The provider is temporarily unavailable (5xx). Retry later.',
  errorDiscoveryTimeout: 'Fetching models timed out. Check server connectivity or retry.',
  errorDiscoveryNetwork: 'Cannot connect to the provider. Check the API address, server network, proxy and TLS configuration.',
  errorDiscoveryRedirect: 'The API address redirected. To protect the key, redirects are blocked. Save the direct API base URL and retry.',
  errorDiscoveryNative: 'Native LiteLLM SDK routing has no model-list endpoint. Add model IDs manually, or configure a LiteLLM Proxy API URL.',
  errorDiscoveryUrl: 'Enter and save the API base URL in step 1 first.',
  errorDiscoveryFormat: 'The provider did not return a valid model list. Check the endpoint or add models manually.',
  errorDiscoveryLarge: 'The provider model list exceeds the response size limit. Use a filtered endpoint or add models manually.'
})
Object.assign(zh, {
  sourceCost: '{value} USD/M', discover: '获取模型列表', modelWorkflow: '获取列表 → 搜索并启用 → 保存模型',
  rateLegend: '费率：积分 / 百万 Token', rateLegendHelp: '输入框为每百万 Token 的积分售价。下方 USD/M 为渠道成本，单位为美元 / 百万 Token。未提供成本不代表免费。',
  verifyShort: '启用前核对费率',
  errorDiscoveryKey: '该接口需要 API 密钥。请在第 1 步填写此渠道商的密钥，保存连接后重试。',
  errorDiscoveryAuth: '密钥鉴权失败（401）。请检查密钥是否有效、是否属于此渠道商，保存连接后重试。',
  errorDiscoveryForbidden: '访问被拒绝（403）。请检查密钥权限及渠道商的地区限制。',
  errorDiscoveryUnsupported: '模型列表接口返回 404/405。请检查 API 基础地址，或手动添加模型。',
  errorDiscoveryRateLimit: '渠道商请求限流（429），请稍后重试。',
  errorDiscoveryUnavailable: '渠道商服务暂时异常（5xx），请稍后重试。',
  errorDiscoveryTimeout: '获取模型超时，请检查服务器网络或重试。',
  errorDiscoveryNetwork: '无法连接渠道商，请检查 API 地址、服务器网络、代理及 TLS 配置。',
  errorDiscoveryRedirect: 'API 地址发生跳转。为保护密钥，系统未跟随跳转；请保存直达的 API 基础地址后重试。',
  errorDiscoveryNative: '原生 LiteLLM SDK 没有统一模型列表接口。请手动添加模型 ID，或配置 LiteLLM Proxy 的 API 地址。',
  errorDiscoveryUrl: '请先在第 1 步填写并保存 API 基础地址。',
  errorDiscoveryFormat: '渠道商未返回有效模型列表，请检查接口地址或手动添加模型。',
  errorDiscoveryLarge: '渠道商返回的模型列表过大，请使用支持筛选的接口或手动添加模型。'
})
Object.assign(tw, {
  sourceCost: '{value} USD/M', discover: '取得模型列表', modelWorkflow: '取得列表 → 搜尋並啟用 → 儲存模型',
  rateLegend: '費率：積分 / 百萬 Token', rateLegendHelp: '輸入框為每百萬 Token 的積分售價。下方 USD/M 為渠道成本，單位為美元 / 百萬 Token。未提供成本不代表免費。',
  verifyShort: '啟用前核對費率',
  errorDiscoveryKey: '此介面需要 API 金鑰。請在第 1 步填寫此渠道商的金鑰，儲存連接後重試。',
  errorDiscoveryAuth: '金鑰驗證失敗（401）。請檢查金鑰是否有效、是否屬於此渠道商，儲存連接後重試。',
  errorDiscoveryForbidden: '存取遭拒（403）。請檢查金鑰權限及渠道商的地區限制。',
  errorDiscoveryUnsupported: '模型列表介面回傳 404/405。請檢查 API 基礎位址，或手動新增模型。',
  errorDiscoveryRateLimit: '渠道商請求限流（429），請稍後重試。',
  errorDiscoveryUnavailable: '渠道商服務暫時異常（5xx），請稍後重試。',
  errorDiscoveryTimeout: '取得模型逾時，請檢查伺服器網路或重試。',
  errorDiscoveryNetwork: '無法連接渠道商，請檢查 API 位址、伺服器網路、代理及 TLS 設定。',
  errorDiscoveryRedirect: 'API 位址發生重新導向。為保護金鑰，系統未跟隨跳轉；請儲存直達的 API 基礎位址後重試。',
  errorDiscoveryNative: '原生 LiteLLM SDK 沒有統一模型列表介面。請手動新增模型 ID，或設定 LiteLLM Proxy 的 API 位址。',
  errorDiscoveryUrl: '請先在第 1 步填寫並儲存 API 基礎位址。',
  errorDiscoveryFormat: '渠道商未回傳有效模型列表，請檢查介面位址或手動新增模型。',
  errorDiscoveryLarge: '渠道商回傳的模型列表過大，請使用支援篩選的介面或手動新增模型。'
})
Object.assign(en, {
  cacheBlank: 'Not applicable',
  cacheNotApplicableHelp: 'Optional: leave blank for Not applicable. Enter 0 only for a free cache bucket. If the provider reports usage for an unpriced bucket, settlement remains pending rather than inventing a charge. Fetching models fills available prices into blank fields.',
  errorModelRate: '{model} · {field}: {reason}',
  rateRequired: 'Enter a rate; input and output are required.',
  verifiedHelp: 'Review input/output rates and token limits before enabling. Cache rates are optional: blank means Not applicable, 0 means free. Fetching models fills available prices into blank fields without enabling models or overwriting existing prices.'
})
Object.assign(zh, {
  cacheBlank: '不适用',
  cacheNotApplicableHelp: '选填，留空即不适用，填 0 表示免费。若渠道实际返回未配置价格的缓存用量，将暂缓结算，不会擅自按免费或估算费率扣款。重新获取模型列表时，空白项会填入可获取的价格。',
  errorModelRate: '{model} · {field}：{reason}',
  rateRequired: '请填写费率，输入和输出为必填项。',
  verifiedHelp: '启用前核对输入、输出费率及 Token 限制。缓存费率选填：留空即不适用，填 0 表示免费。获取模型列表会补充空白项的可用价格，不会自动启用或覆盖已有价格。'
})
Object.assign(tw, {
  cacheBlank: '不適用',
  cacheNotApplicableHelp: '選填，留空即不適用，填 0 表示免費。若渠道實際回傳未設定價格的快取用量，將暫緩結算，不會擅自按免費或估算費率扣款。重新取得模型列表時，空白項會填入可取得的價格。',
  errorModelRate: '{model} · {field}：{reason}',
  rateRequired: '請填寫費率，輸入和輸出為必填項。',
  verifiedHelp: '啟用前核對輸入、輸出費率及 Token 限制。快取費率選填：留空即不適用，填 0 表示免費。取得模型列表會補充空白項的可用價格，不會自動啟用或覆蓋既有價格。'
})
Object.assign(en, {
  chooseModel: 'AI model', modelDetails: 'Details', rateUnit: 'Credits / 1M tokens', noMatchingModels: 'No matching models',
  reasoningEffort: 'Reasoning effort', thinkingMode: 'Thinking mode', reasoningHelp: 'Only options advertised by this provider are available. More reasoning may take longer and use more billable output tokens. Default leaves the setting to the model.',
  effort_default: 'Default', effort_off: 'Off', effort_on: 'On', effort_none: 'Off', effort_minimal: 'Minimal', effort_low: 'Low', effort_medium: 'Medium', effort_high: 'High', effort_xhigh: 'Extra high', effort_max: 'Max',
  composerSend: 'Send', composerWorking: 'Generating', composerShortcut: 'Enter to send · Shift / Ctrl / ⌘ + Enter for a new line'
})
Object.assign(zh, {
  chooseModel: 'AI 模型', modelDetails: '详情', rateUnit: '积分 / 百万 Token', noMatchingModels: '没有匹配的模型',
  reasoningEffort: '思考强度', thinkingMode: '思考模式', reasoningHelp: '仅显示渠道明确支持的选项。更多思考可能增加等待时间和输出 Token 费用；默认表示使用模型自身设置。',
  effort_default: '默认', effort_off: '关闭', effort_on: '开启', effort_none: '关闭', effort_minimal: '极低', effort_low: '低', effort_medium: '中', effort_high: '高', effort_xhigh: '超高', effort_max: '最高',
  composerSend: '发送', composerWorking: '生成中', composerShortcut: 'Enter 发送 · Shift / Ctrl / ⌘ + Enter 换行'
})
Object.assign(tw, {
  chooseModel: 'AI 模型', modelDetails: '詳情', rateUnit: '積分 / 百萬 Token', noMatchingModels: '沒有符合的模型',
  reasoningEffort: '思考強度', thinkingMode: '思考模式', reasoningHelp: '僅顯示渠道明確支援的選項。更多思考可能增加等待時間與輸出 Token 費用；預設表示使用模型自身設定。',
  effort_default: '預設', effort_off: '關閉', effort_on: '開啟', effort_none: '關閉', effort_minimal: '極低', effort_low: '低', effort_medium: '中', effort_high: '高', effort_xhigh: '超高', effort_max: '最高',
  composerSend: '傳送', composerWorking: '產生中', composerShortcut: 'Enter 傳送 · Shift / Ctrl / ⌘ + Enter 換行'
})
Object.assign(en, { ai_charge: 'AI usage', ai_pending: 'AI pending', ai_no_charge: 'AI · no charge', heldCredits: '{amount} held', retryUsage: 'Retry' })
Object.assign(zh, { ai_charge: 'AI 消费', ai_pending: 'AI 待结算', ai_no_charge: 'AI 未扣费', heldCredits: '暂冻结 {amount}', retryUsage: '重试' })
Object.assign(tw, { ai_charge: 'AI 消費', ai_pending: 'AI 待結算', ai_no_charge: 'AI 未扣費', heldCredits: '暫凍結 {amount}', retryUsage: '重試' })
export default { 'en-US': flatten(en), 'zh-CN': flatten(zh), 'zh-TW': flatten(tw) }
