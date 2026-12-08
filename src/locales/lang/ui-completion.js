const keys = [
  'backtest.chartContext',
  'profile.mfa.qrCode',
  'strategyV2.strategyNotFound',
  'brokerAccounts.ibkr.presetLive',
  'brokerAccounts.ibkr.presetPaper'
]

const translations = {
  'en-US': ['Backtest chart context', 'Two-factor authentication QR code', 'Strategy not found.', '{client} Live ({port})', '{client} Paper ({port})'],
  'zh-CN': ['回测图表说明', '两步验证二维码', '未找到策略。', '{client} 实盘（{port}）', '{client} 模拟（{port}）'],
  'zh-TW': ['回測圖表說明', '兩步驗證 QR 碼', '找不到策略。', '{client} 實盤（{port}）', '{client} 模擬（{port}）'],
  'de-DE': ['Kontext des Backtest-Diagramms', 'QR-Code für Zwei-Faktor-Authentifizierung', 'Strategie nicht gefunden.', '{client} Echtgeld ({port})', '{client} Simulation ({port})'],
  'fr-FR': ['Contexte du graphique de backtest', 'Code QR d’authentification à deux facteurs', 'Stratégie introuvable.', '{client} Réel ({port})', '{client} Simulation ({port})'],
  'ja-JP': ['バックテストチャートの説明', '二要素認証のQRコード', '戦略が見つかりません。', '{client} 実取引（{port}）', '{client} 模擬取引（{port}）'],
  'ko-KR': ['백테스트 차트 설명', '2단계 인증 QR 코드', '전략을 찾을 수 없습니다.', '{client} 실거래 ({port})', '{client} 모의거래 ({port})'],
  'ar-SA': ['سياق مخطط الاختبار التاريخي', 'رمز QR للمصادقة الثنائية', 'الاستراتيجية غير موجودة.', '{client} تداول حقيقي ({port})', '{client} تداول تجريبي ({port})'],
  'ru-RU': ['Контекст графика бэктеста', 'QR-код двухфакторной аутентификации', 'Стратегия не найдена.', '{client} Реальный счёт ({port})', '{client} Демо-счёт ({port})'],
  'th-TH': ['คำอธิบายกราฟแบ็กเทสต์', 'คิวอาร์โค้ดยืนยันตัวตนสองขั้นตอน', 'ไม่พบกลยุทธ์', '{client} บัญชีจริง ({port})', '{client} บัญชีทดลอง ({port})'],
  'vi-VN': ['Thông tin biểu đồ kiểm thử', 'Mã QR xác thực hai yếu tố', 'Không tìm thấy chiến lược.', '{client} Giao dịch thật ({port})', '{client} Giao dịch mô phỏng ({port})']
}

const languageLabels = {
  'en-US': 'Language',
  'zh-CN': '语言',
  'zh-TW': '語言',
  'de-DE': 'Sprache',
  'fr-FR': 'Langue',
  'ja-JP': '言語',
  'ko-KR': '언어',
  'ar-SA': 'اللغة',
  'ru-RU': 'Язык',
  'th-TH': 'ภาษา',
  'vi-VN': 'Ngôn ngữ'
}

export default Object.fromEntries(Object.entries(translations).map(([lang, values]) => [lang, {
  ...Object.fromEntries(keys.map((key, index) => [key, values[index]])),
  'navBar.lang': languageLabels[lang],
  'fastAnalysis.unit.bps': 'bps'
}]))
