import ar from './backtest-chat/ar-SA.js'
import de from './backtest-chat/de-DE.js'
import fr from './backtest-chat/fr-FR.js'
import ja from './backtest-chat/ja-JP.js'
import ko from './backtest-chat/ko-KR.js'
import ru from './backtest-chat/ru-RU.js'
import th from './backtest-chat/th-TH.js'
import vi from './backtest-chat/vi-VN.js'

const en = {
  experimentPlan: 'Hypothesis & validation', experimentStart: 'Test adjustment', experimentCancel: 'Cancel',
  experimentConfirm: 'Backtest this change against the original and save a separate draft?',
  experimentRunning: 'Comparing original and adjusted parameters…', experimentCancelled: 'Experiment cancelled',
  experimentComplete: 'Comparison complete', experimentReturn: 'Validation return change', experimentDrawdown: 'Drawdown change',
  experimentScope: 'Historical split validation, not unseen out-of-sample evidence. Original strategy unchanged.',
  experimentAnalyze: 'Discuss results', experimentOpen: 'Open experiment', experimentReconnect: 'Reconnect',
  experimentFollowup: 'Review this experiment against the original: what improved, what worsened, and should we retain or discard this adjustment?',
  experimentUnavailable: 'This proposal is no longer available. Ask for a new adjustment.',
  experimentFailed: 'Experiment failed', experimentUnknownReason: 'No failure details were returned. Check the backtest data and parameters before revising this proposal.',
  experimentRevise: 'Revise proposal', experimentRetry: 'Retry experiment', experimentDelta: '{value} pp',
  experimentRevisePrompt: 'The experiment “{title}” failed: {reason}\nExplain what needs fixing and propose an adjustment we can test again.',
  experimentConnection: 'Unable to read experiment status. Reconnect before starting another experiment.',
  title: 'AI Backtest', welcome: 'What should change after this backtest?',
  placeholder: 'Ask about this backtest or a specific adjustment…',
  compare: 'Compare another backtest (optional)',
  compareAction: 'Compare', compareHelp: 'Choose another saved run. Comparisons use a separate conversation; clear the selection to return to this run.',
  contextInfo: 'Analysis context',
  unavailable: 'This analysis did not complete. Try again or choose another model.',
  emptyResponse: 'No readable answer was returned. Try again or choose another model.',
  inputLimit: 'The analysis exceeds this model’s input limit. Start a new conversation or choose a larger-context model.',
  budgetExceeded: 'The request exceeds the per-task credit budget. Choose a lower-cost model or ask an administrator to adjust the budget.',
  insufficientCredits: 'Not enough available credits for this request.',
  pendingLimit: 'Other AI requests are pending. Try again when they finish.',
  modelUnavailable: 'This model’s billing configuration is unavailable. Choose another model.',
  billingUnavailable: 'AI billing validation failed. Please try again later.',
  contextHelp: 'Analyzes this saved run’s code, parameters and trades, not subsequent editor changes. Charged by actual AI token usage.',
  'prompt.why': 'Why did this backtest make or lose money?',
  'prompt.trades': 'Which trades and periods contributed most to losses?',
  'prompt.adjust': 'What should I adjust first, and why?',
  'prompt.compare': 'Compare the selected runs: what changed, and is it actually better?',
  frozenSource: 'Source matches this backtest', sourceMissing: 'Matching source snapshot unavailable',
  sourceTruncated: 'Source outline shortened', sampled: 'Sampled trades; not the complete ledger',
  coverage: 'Closed trades provided: {included} / {total}', differences: 'Comparison differences',
  runUnavailable: 'Select an available completed backtest.', historyUnavailable: 'This analysis history is unavailable.',
  sameRun: 'Select a different backtest for comparison.', invalidRequest: 'Check the selected backtest and question.',
  contextTooLarge: 'This conversation is too long. Start a new conversation.', failed: 'Backtest analysis failed. Check history before retrying.',
  'field.start_date': 'Start date', 'field.end_date': 'End date', 'field.market': 'Market', 'field.symbol': 'Instrument',
  'field.market_type': 'Market type', 'field.timeframe': 'Timeframe', 'field.initial_capital': 'Initial capital',
  'field.commission': 'Commission', 'field.slippage': 'Slippage', 'field.leverage': 'Leverage',
  'field.engine_version': 'Engine', 'field.code_hash': 'Source', 'field.parameters': 'Parameters',
  'field.manifest': 'Strategy contract', 'field.executionAssumptions': 'Execution assumptions',
  'field.dataProvenance': 'Data coverage', 'field.compatibility': 'Legacy compatibility'
}
const zh = {
  experimentPlan: '调整依据与验证方法', experimentStart: '验证调整', experimentCancel: '取消',
  experimentConfirm: '与原参数对照回测，并保存为独立实验草稿？',
  experimentRunning: '正在对照回测原参数与调整参数…', experimentCancelled: '实验已取消',
  experimentComplete: '对照回测完成', experimentReturn: '验证段收益变化', experimentDrawdown: '回撤变化',
  experimentScope: '历史分段验证，不代表未见样本的表现。原策略保持不变。',
  experimentAnalyze: '讨论实验结果', experimentOpen: '打开实验版本', experimentReconnect: '重新连接',
  experimentFollowup: '请对比这次实验与原策略：改善了什么、恶化了什么，这项调整应该保留还是放弃？',
  experimentUnavailable: '该调整方案已不可用，请重新提出调整建议。',
  experimentFailed: '实验失败', experimentUnknownReason: '未返回具体原因，请先检查回测数据与参数，再修改方案。',
  experimentRevise: '修改方案', experimentRetry: '重新验证', experimentDelta: '{value} 个百分点',
  experimentRevisePrompt: '实验“{title}”失败了：{reason}\n请说明需要修复什么，并给出可重新验证的调整方案。',
  experimentConnection: '暂时无法读取实验状态，请恢复连接后再发起实验。',
  title: 'AI 回测助手', welcome: '这次回测，下一步怎么改？', placeholder: '问问亏损原因，或讨论具体改法…',
  compare: '选择另一条回测', contextHelp: '分析本次保存的代码、参数和交易，不使用编辑器中后续修改的内容。按实际 AI Token 用量计费。',
  compareAction: '对比', compareHelp: '选择另一条已保存的回测。对比使用独立会话，清除选择后返回当前回测的会话。', contextInfo: '分析范围',
  unavailable: '本次分析未完成，可重新提问或更换模型。', emptyResponse: '模型未返回可读取的回答，可重新提问或更换模型。',
  inputLimit: '分析内容超过该模型的输入上限，请新建会话或选择支持更长上下文的模型。',
  budgetExceeded: '本次请求超过单任务积分预算，请换用低费率模型或联系管理员调整预算。',
  insufficientCredits: '可用积分不足，暂时无法发起本次分析。', pendingLimit: '还有 AI 请求未完成，请稍后再试。',
  modelUnavailable: '该模型的计费配置不可用，请更换模型。', billingUnavailable: 'AI 计费校验未通过，请稍后重试。',
  'prompt.why': '这次回测为什么赚、为什么亏？', 'prompt.trades': '哪些交易、哪些阶段拖累最大？',
  'prompt.adjust': '优先调整哪里？说明具体改法和依据', 'prompt.compare': '对比选中的两次回测，改了什么、真的变好了吗？',
  frozenSource: '代码与本次回测一致', sourceMissing: '未找到匹配的历史代码', sourceTruncated: '代码摘要已截短',
  sampled: '交易记录已抽样，并非完整账本', coverage: '已提供平仓交易 {included} / {total} 笔', differences: '对比条件差异',
  runUnavailable: '请选择可用的已完成回测。', historyUnavailable: '该分析记录不可用。', sameRun: '请选择另一条回测进行对比。',
  invalidRequest: '请检查选中的回测和问题。', contextTooLarge: '本次对话过长，请新建会话。', failed: '回测分析失败，请先查看历史记录再重试。',
  'field.start_date': '开始日期', 'field.end_date': '结束日期', 'field.market': '市场', 'field.symbol': '标的',
  'field.market_type': '市场类型', 'field.timeframe': '周期', 'field.initial_capital': '初始资金',
  'field.commission': '手续费', 'field.slippage': '滑点', 'field.leverage': '杠杆', 'field.engine_version': '回测引擎',
  'field.code_hash': '代码', 'field.parameters': '参数', 'field.manifest': '策略契约',
  'field.executionAssumptions': '成交假设', 'field.dataProvenance': '数据覆盖', 'field.compatibility': '旧记录兼容'
}
const tw = {
  ...zh, title: 'AI 回測助手', welcome: '這次回測，下一步怎麼改？', placeholder: '詢問虧損原因，或討論具體改法…',
  experimentPlan: '調整依據與驗證方法', experimentStart: '驗證調整', experimentCancel: '取消',
  experimentConfirm: '與原參數對照回測，並儲存為獨立實驗草稿？',
  experimentRunning: '正在對照回測原參數與調整參數…', experimentCancelled: '實驗已取消',
  experimentComplete: '對照回測完成', experimentReturn: '驗證段收益變化', experimentDrawdown: '回撤變化',
  experimentScope: '歷史分段驗證，不代表未見樣本的表現。原策略保持不變。',
  experimentAnalyze: '討論實驗結果', experimentOpen: '開啟實驗版本', experimentReconnect: '重新連線',
  experimentFollowup: '請對比這次實驗與原策略：改善了什麼、惡化了什麼，這項調整應該保留還是放棄？',
  experimentUnavailable: '該調整方案已不可用，請重新提出調整建議。',
  experimentFailed: '實驗失敗', experimentUnknownReason: '未返回具體原因，請先檢查回測資料與參數，再修改方案。',
  experimentRevise: '修改方案', experimentRetry: '重新驗證', experimentDelta: '{value} 個百分點',
  experimentRevisePrompt: '實驗「{title}」失敗了：{reason}\n請說明需要修復什麼，並提出可重新驗證的調整方案。',
  experimentConnection: '暫時無法讀取實驗狀態，請恢復連線後再發起實驗。',
  compare: '選擇另一筆回測', contextHelp: '分析本次儲存的程式碼、參數與交易，不使用編輯器中後續修改的內容。依實際 AI Token 用量計費。',
  compareAction: '對比', compareHelp: '選擇另一筆已儲存的回測。對比使用獨立對話，清除選擇後返回目前回測的對話。', contextInfo: '分析範圍',
  unavailable: '本次分析未完成，可重新提問或更換模型。', emptyResponse: '模型未返回可讀取的回答，可重新提問或更換模型。',
  inputLimit: '分析內容超過該模型的輸入上限，請新建對話或選擇支援更長上下文的模型。',
  budgetExceeded: '本次請求超過單任務積分預算，請換用低費率模型或聯絡管理員調整預算。',
  insufficientCredits: '可用積分不足，暫時無法發起本次分析。', pendingLimit: '還有 AI 請求未完成，請稍後再試。',
  modelUnavailable: '該模型的計費設定不可用，請更換模型。', billingUnavailable: 'AI 計費檢查未通過，請稍後重試。',
  'prompt.why': '這次回測為什麼賺、為什麼虧？', 'prompt.trades': '哪些交易、哪些階段拖累最大？',
  'prompt.adjust': '優先調整哪裡？說明具體改法與依據', 'prompt.compare': '對比選中的兩次回測，改了什麼、真的變好了嗎？',
  frozenSource: '程式碼與本次回測一致', sourceMissing: '未找到匹配的歷史程式碼', sourceTruncated: '程式碼摘要已截短',
  sampled: '交易紀錄已抽樣，並非完整帳本', coverage: '已提供平倉交易 {included} / {total} 筆', differences: '對比條件差異'
}
const translations = {
  'en-US': en, 'zh-CN': zh, 'zh-TW': tw,
  'ar-SA': ar, 'de-DE': de, 'fr-FR': fr, 'ja-JP': ja,
  'ko-KR': ko, 'ru-RU': ru, 'th-TH': th, 'vi-VN': vi
}

export default Object.fromEntries(Object.entries(translations).map(([locale, entries]) => [
  locale, Object.fromEntries(Object.entries(entries).map(([key, value]) => ['backtestChat.' + key, value]))
]))
