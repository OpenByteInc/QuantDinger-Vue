const key = 'backtestReplay.refetchedHistory'

const messages = {
  'en-US': { [key]: 'The original candle snapshot is unavailable. This replay uses historical market data retrieved now; prices may differ from the original backtest.' },
  'zh-CN': { [key]: '原始行情快照不可用，当前回放使用重新获取的历史行情，价格可能与原回测有所差异。' },
  'zh-TW': { [key]: '原始行情快照不可用，目前回放使用重新取得的歷史行情，價格可能與原回測有所差異。' },
  'ja-JP': { [key]: '元のローソク足スナップショットを利用できないため、現在取得した過去の市場データを使用しています。価格は元のバックテストと異なる場合があります。' },
  'ko-KR': { [key]: '원본 캔들 스냅샷을 사용할 수 없어 현재 조회한 과거 시세를 사용합니다. 원래 백테스트와 가격이 다를 수 있습니다.' },
  'de-DE': { [key]: 'Der ursprüngliche Kurssnapshot ist nicht verfügbar. Die Wiedergabe verwendet neu abgerufene historische Kurse, die vom ursprünglichen Backtest abweichen können.' },
  'fr-FR': { [key]: 'Les bougies d’origine sont indisponibles. La relecture utilise des cours historiques récupérés maintenant, qui peuvent différer du backtest initial.' },
  'ru-RU': { [key]: 'Исходный снимок свечей недоступен. Используются заново загруженные исторические котировки; цены могут отличаться от исходного бэктеста.' },
  'ar-SA': { [key]: 'لقطة الشموع الأصلية غير متاحة. تستخدم الإعادة بيانات سوق تاريخية تم جلبها الآن، وقد تختلف الأسعار عن الاختبار الأصلي.' },
  'th-TH': { [key]: 'ไม่มีข้อมูลแท่งเทียนต้นฉบับ การเล่นย้อนหลังใช้ข้อมูลตลาดย้อนหลังที่ดึงมาใหม่ ราคาอาจแตกต่างจากการทดสอบเดิม' },
  'vi-VN': { [key]: 'Không có ảnh chụp dữ liệu nến gốc. Bản phát lại sử dụng dữ liệu thị trường lịch sử vừa tải, nên giá có thể khác với lần kiểm thử ban đầu.' }
}

const historyHints = {
  'en-US': 'Starts with up to 1,500 candles at the original backtest interval. Drag left to load earlier history and its trade markers. Use Indicators to add overlays or subcharts.',
  'zh-CN': '首次加载原回测周期最近的 1,500 根 K 线，向左拖动可继续加载更早行情及买卖点；通过“指标”添加主图或副图指标。',
  'zh-TW': '首次載入原回測週期最近的 1,500 根 K 線，向左拖動可繼續載入更早行情及買賣點；透過「指標」新增主圖或副圖指標。',
  'ja-JP': '元のバックテスト時間足で直近最大1,500本を表示します。左へ移動すると過去の足と売買マーカーを読み込みます。「指標」からメインチャートやサブチャートに追加できます。',
  'ko-KR': '원래 백테스트 주기의 최근 캔들을 최대 1,500개 표시합니다. 왼쪽으로 이동하면 이전 시세와 매매 지점을 불러옵니다. 지표 메뉴에서 주 차트나 보조 차트 지표를 추가할 수 있습니다.',
  'de-DE': 'Zunächst werden bis zu 1.500 Kerzen im ursprünglichen Backtest-Intervall geladen. Nach links ziehen lädt ältere Kurse und Handelsmarkierungen. Über Indikatoren lassen sich Overlays und Unterdiagramme hinzufügen.',
  'fr-FR': 'Charge d’abord jusqu’à 1 500 bougies dans l’intervalle du backtest. Faites glisser vers la gauche pour charger l’historique et les marqueurs de transactions. Ajoutez des indicateurs depuis le menu Indicateurs.',
  'ru-RU': 'Сначала загружаются до 1 500 последних свечей с исходным интервалом бэктеста. Перемещение влево загружает более ранние свечи и отметки сделок. Индикаторы добавляются через меню индикаторов.',
  'ar-SA': 'تُحمّل أولاً حتى 1,500 شمعة بأُطر الاختبار الأصلية. اسحب إلى اليسار لتحميل البيانات الأقدم وعلامات التداول. أضف المؤشرات إلى الرسم الرئيسي أو الرسوم الفرعية من قائمة المؤشرات.',
  'th-TH': 'เริ่มด้วยแท่งเทียนล่าสุดสูงสุด 1,500 แท่งตามช่วงเวลาของการทดสอบเดิม ลากไปทางซ้ายเพื่อโหลดข้อมูลและจุดซื้อขายก่อนหน้า เพิ่มอินดิเคเตอร์บนกราฟหลักหรือกราฟย่อยได้จากเมนูอินดิเคเตอร์',
  'vi-VN': 'Ban đầu tải tối đa 1.500 nến gần nhất theo khung thời gian gốc. Kéo sang trái để tải lịch sử và điểm giao dịch cũ hơn. Dùng menu Chỉ báo để thêm chỉ báo trên biểu đồ chính hoặc biểu đồ phụ.'
}

const customIndicatorLabels = {
  'en-US': 'Custom indicators',
  'zh-CN': '自定义指标',
  'zh-TW': '自訂指標',
  'ja-JP': 'カスタム指標',
  'ko-KR': '사용자 지정 지표',
  'de-DE': 'Eigene Indikatoren',
  'fr-FR': 'Indicateurs personnalisés',
  'ru-RU': 'Свои индикаторы',
  'ar-SA': 'المؤشرات المخصصة',
  'th-TH': 'อินดิเคเตอร์ที่กำหนดเอง',
  'vi-VN': 'Chỉ báo tùy chỉnh'
}

export default Object.fromEntries(Object.entries(messages).map(([locale, values]) => [
  locale, { ...values, 'backtestReplay.historyHint': historyHints[locale], 'backtestReplay.customIndicators': customIndicatorLabels[locale] }
]))
