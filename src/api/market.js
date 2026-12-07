import request, { AI_CHAT_TIMEOUT, AI_INTENT_TIMEOUT } from '@/utils/request'

const marketApi = {
  // Watchlist
  GetWatchlist: '/api/market/watchlist/get',
  AddWatchlist: '/api/market/watchlist/add',
  RemoveWatchlist: '/api/market/watchlist/remove',
  GetWatchlistPrices: '/api/market/watchlist/prices',
  // AI chat (optional)
  ChatMessage: '/api/ai/chat/message',
  ExportChatReportPdf: '/api/ai/chat/report/pdf',
  ShareChatReport: '/api/ai/chat/report/share',
  GetChatHistory: '/api/ai/chat/history',
  GetChatSessions: '/api/ai/chat/sessions',
  DeleteChatSession: '/api/ai/chat/sessions',
  SaveChatHistory: '/api/ai/chat/history/save',
  SaveCopilotMessage: '/api/ai/chat/message/local',
  PromptLibrary: '/api/ai/prompt-library',
  CopilotEvents: '/api/ai/events',
  CopilotEventSummary: '/api/ai/events/summary',
  AgentPreflight: '/api/ai/agent/preflight',
  AgentIntent: '/api/ai/agent/intent',
  AiSkills: '/api/ai/skills',
  AiTools: '/api/ai/tools',
  UserMemory: '/api/ai/memory',
  // Public config
  GetConfig: '/api/market/config',
  GetMenuFooterConfig: '/api/market/menuFooterConfig',
  // Market metadata
  GetMarketTypes: '/api/market/types',
  // Symbol search
  SearchSymbols: '/api/market/symbols/search',
  SearchAssets: '/api/market/assets/search',
  GetAssetCapabilities: '/api/market/assets/capabilities',
  GetSymbolCapabilities: '/api/market/symbols/capabilities',
  GetHotSymbols: '/api/market/symbols/hot'
}

export function getWatchlist (parameter) {
  return request({
    url: marketApi.GetWatchlist,
    method: 'get',
    params: parameter
  })
}

export function addWatchlist (parameter) {
  return request({
    url: marketApi.AddWatchlist,
    method: 'post',
    data: parameter
  })
}

export function removeWatchlist (parameter) {
  return request({
    url: marketApi.RemoveWatchlist,
    method: 'post',
    data: parameter
  })
}

export function getWatchlistPrices () {
  return request({
    url: marketApi.GetWatchlistPrices,
    method: 'get'
  })
}

export function chatMessage (parameter, requestId) {
  return request({
    url: marketApi.ChatMessage,
    headers: requestId ? { 'Idempotency-Key': requestId } : {},
    method: 'post',
    data: parameter,
    timeout: AI_CHAT_TIMEOUT
  })
}

export function exportChatReportPdf (parameter) {
  return request({
    url: marketApi.ExportChatReportPdf,
    method: 'post',
    data: parameter,
    responseType: 'blob',
    timeout: 120000
  })
}

export function createChatReportShare (parameter) {
  return request({
    url: marketApi.ShareChatReport,
    method: 'post',
    data: parameter
  })
}

export function getSharedChatReport (token) {
  return request({
    url: `${marketApi.ShareChatReport}/${encodeURIComponent(token)}`,
    method: 'get'
  })
}

export function getChatHistory (parameter) {
  return request({
    url: marketApi.GetChatHistory,
    method: 'get',
    params: parameter
  })
}

export function getChatSessions (parameter) {
  return request({
    url: marketApi.GetChatSessions,
    method: 'get',
    params: parameter
  })
}

export function deleteChatSession (sessionId) {
  return request({
    url: `${marketApi.DeleteChatSession}/${sessionId}`,
    method: 'delete'
  })
}

export function saveCopilotMessage (parameter) {
  return request({
    url: marketApi.SaveCopilotMessage,
    method: 'post',
    data: parameter
  })
}

export function getSavedPrompts (parameter) {
  return request({
    url: marketApi.PromptLibrary,
    method: 'get',
    params: parameter
  })
}

export function savePrompt (parameter) {
  return request({
    url: marketApi.PromptLibrary,
    method: 'post',
    data: parameter
  })
}

export function deleteSavedPrompt (promptId) {
  return request({
    url: `${marketApi.PromptLibrary}/${promptId}`,
    method: 'delete'
  })
}

export function trackCopilotEvent (parameter) {
  return request({
    url: marketApi.CopilotEvents,
    method: 'post',
    data: parameter
  })
}

export function getCopilotEventSummary () {
  return request({
    url: marketApi.CopilotEventSummary,
    method: 'get'
  })
}

export function getAgentPreflight () {
  return request({
    url: marketApi.AgentPreflight,
    method: 'get'
  })
}

export function classifyAgentIntent (parameter) {
  return request({
    url: marketApi.AgentIntent,
    method: 'post',
    timeout: AI_INTENT_TIMEOUT,
    data: parameter
  })
}

export function getAiSkills (parameter) {
  return request({
    url: marketApi.AiSkills,
    method: 'get',
    params: parameter
  })
}

export function getAiSkillPrompt (skillId, parameter) {
  return request({
    url: `${marketApi.AiSkills}/${skillId}/prompt`,
    method: 'post',
    data: parameter
  })
}

export function getAiTools (parameter) {
  return request({
    url: marketApi.AiTools,
    method: 'get',
    params: parameter
  })
}

export function installAiSkill (parameter) {
  return request({
    url: `${marketApi.AiSkills}/install`,
    method: 'post',
    data: parameter
  })
}

export function updateAiSkill (skillId, parameter) {
  return request({
    url: `${marketApi.AiSkills}/${skillId}`,
    method: 'patch',
    data: parameter
  })
}

export function deleteAiSkill (skillId) {
  return request({
    url: `${marketApi.AiSkills}/${skillId}`,
    method: 'delete'
  })
}

export function getUserMemory () {
  return request({
    url: marketApi.UserMemory,
    method: 'get'
  })
}

export function saveUserMemory (parameter) {
  return request({
    url: marketApi.UserMemory,
    method: 'post',
    data: parameter
  })
}

export function deleteUserMemory (memoryId) {
  return request({
    url: `${marketApi.UserMemory}/${memoryId}`,
    method: 'delete'
  })
}

export function updateUserMemory (memoryId, parameter) {
  return request({
    url: `${marketApi.UserMemory}/${memoryId}`,
    method: 'patch',
    data: parameter
  })
}

export function getChatSessionMemory (sessionId) {
  return request({
    url: `${marketApi.GetChatSessions}/${sessionId}/memory`,
    method: 'get'
  })
}

export function clearChatSessionMemory (sessionId) {
  return request({
    url: `${marketApi.GetChatSessions}/${sessionId}/memory`,
    method: 'delete'
  })
}

export function searchSymbols (parameter) {
  return request({
    url: marketApi.SearchSymbols,
    method: 'get',
    params: parameter
  })
}

export function searchAssets (parameter) {
  return request({
    url: marketApi.SearchAssets,
    method: 'get',
    params: parameter
  })
}

export function getFuturesProducts () {
  return request({ url: '/api/market/futures/products', method: 'get' })
}

export function getAssetCapabilities (parameter) {
  return request({
    url: marketApi.GetAssetCapabilities,
    method: 'get',
    params: parameter
  })
}

export function getSymbolCapabilities (parameter) {
  return request({
    url: marketApi.GetSymbolCapabilities,
    method: 'get',
    params: parameter
  })
}

export function getHotSymbols (parameter) {
  return request({
    url: marketApi.GetHotSymbols,
    method: 'get',
    params: parameter
  })
}
