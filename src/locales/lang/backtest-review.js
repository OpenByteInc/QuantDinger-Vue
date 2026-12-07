const keys = ['modelHelp', 'executionDetail', 'averageFillPrice', 'executionDetailHint']
const messages = {
  'en-US': ['Rules & limitations', 'Execution detail', 'Average fill price', 'Select a chart marker or a fill above. Same-candle fills are grouped: weighted price, total quantity and amount; fees excluded.'],
  'zh-CN': ['规则与限制', '成交详情', '成交均价', '点击买卖点或切换上方成交记录。同根 K 线的同类成交合并展示：价格为加权均价，数量与金额为合计，不含手续费。'],
  'zh-TW': ['規則與限制', '成交詳情', '成交均價', '點擊買賣點或切換上方成交記錄。同根 K 線的同類成交合併展示：價格為加權均價，數量與金額為合計，不含手續費。'],
  'de-DE': ['Regeln und Grenzen', 'Ausführungsdetails', 'Mittlerer Ausführungskurs', 'Markierung oder Ausführung auswählen. Gleichartige Ausführungen pro Kerze: gewichteter Kurs, Gesamtmenge und Gesamtbetrag ohne Gebühren.'],
  'fr-FR': ['Règles et limites', 'Détail d’exécution', 'Prix moyen exécuté', 'Sélectionnez un repère ou une exécution. Les exécutions similaires par bougie sont regroupées : prix pondéré, quantité et montant totaux hors frais.'],
  'ja-JP': ['ルールと制限', '約定詳細', '平均約定価格', 'チャートのマーカーまたは約定を選択。同じ足の同種約定は加重平均価格・合計数量・合計金額で表示します。手数料は含みません。'],
  'ko-KR': ['규칙 및 제한', '체결 상세', '평균 체결가', '차트 표시 또는 체결을 선택하세요. 같은 봉의 동일 유형 체결은 가중 평균 가격, 총수량 및 총금액으로 표시하며 수수료는 제외합니다.'],
  'ru-RU': ['Правила и ограничения', 'Детали исполнения', 'Средняя цена исполнения', 'Выберите метку или исполнение. Однотипные исполнения свечи объединены: средневзвешенная цена, общий объём и сумма без комиссий.'],
  'vi-VN': ['Quy tắc và giới hạn', 'Chi tiết khớp lệnh', 'Giá khớp trung bình', 'Chọn dấu trên biểu đồ hoặc lần khớp. Các lần khớp cùng loại trong một nến được gộp: giá bình quân gia quyền, tổng lượng và tổng tiền, chưa gồm phí.'],
  'th-TH': ['กฎและข้อจำกัด', 'รายละเอียดการจับคู่', 'ราคาจับคู่เฉลี่ย', 'เลือกจุดบนกราฟหรือรายการจับคู่ รายการประเภทเดียวกันในแท่งเดียวรวมเป็นราคาเฉลี่ยถ่วงน้ำหนัก ปริมาณและมูลค่ารวม ไม่รวมค่าธรรมเนียม'],
  'ar-SA': ['القواعد والقيود', 'تفاصيل التنفيذ', 'متوسط سعر التنفيذ', 'اختر علامة على الرسم أو عملية تنفيذ. تُجمع العمليات المماثلة في الشمعة: متوسط السعر المرجح وإجمالي الكمية والقيمة دون الرسوم.']
}

const actions = {
  'en-US': ['Entry', 'Exit'], 'zh-CN': ['开仓', '平仓'], 'zh-TW': ['開倉', '平倉'],
  'de-DE': ['Einstieg', 'Ausstieg'], 'fr-FR': ['Entrée', 'Sortie'], 'ja-JP': ['新規', '決済'],
  'ko-KR': ['진입', '청산'], 'ru-RU': ['Вход', 'Выход'], 'vi-VN': ['Mở vị thế', 'Đóng vị thế'],
  'th-TH': ['เปิดสถานะ', 'ปิดสถานะ'], 'ar-SA': ['فتح المركز', 'إغلاق المركز']
}

const coverage = {
  'en-US': ['Data coverage', 'View excluded instruments', 'Exclusion reason'],
  'zh-CN': ['数据覆盖', '查看排除明细', '排除原因'],
  'zh-TW': ['資料涵蓋範圍', '查看排除明細', '排除原因'],
  'de-DE': ['Datenabdeckung', 'Ausgeschlossene Instrumente', 'Ausschlussgrund'],
  'fr-FR': ['Couverture des données', 'Voir les instruments exclus', 'Motif d’exclusion'],
  'ja-JP': ['データカバレッジ', '除外銘柄の詳細', '除外理由'],
  'ko-KR': ['데이터 범위', '제외 종목 보기', '제외 사유'],
  'ru-RU': ['Покрытие данных', 'Исключённые инструменты', 'Причина исключения'],
  'vi-VN': ['Phạm vi dữ liệu', 'Xem mã bị loại', 'Lý do loại'],
  'th-TH': ['ความครอบคลุมของข้อมูล', 'ดูหลักทรัพย์ที่ถูกยกเว้น', 'เหตุผลที่ยกเว้น'],
  'ar-SA': ['تغطية البيانات', 'عرض الأدوات المستبعدة', 'سبب الاستبعاد']
}

const reviewLabels = {
  'en-US': ['Trade review', 'P&L by instrument', 'Select an instrument to view its profit and loss, candlestick chart and trades.', 'Select an instrument to view its trades below.'],
  'zh-CN': ['交易复盘', '各标的盈亏', '选择一个标的，查看它的盈亏、K 线和买卖记录。', '点击标的，在下方查看它的交易记录。'],
  'zh-TW': ['交易複盤', '各標的損益', '選擇一個標的，查看它的損益、K 線和買賣紀錄。', '點擊標的，在下方查看它的交易紀錄。'],
  'de-DE': ['Handelsrückblick', 'Gewinn und Verlust je Instrument', 'Wählen Sie ein Instrument, um Gewinn und Verlust, Kerzenchart und Trades anzuzeigen.', 'Wählen Sie ein Instrument, um dessen Trades unten anzuzeigen.'],
  'fr-FR': ['Bilan des transactions', 'Gains et pertes par instrument', 'Sélectionnez un instrument pour consulter ses gains et pertes, son graphique en chandeliers et ses transactions.', 'Sélectionnez un instrument pour voir ses transactions ci-dessous.'],
  'ja-JP': ['取引の振り返り', '銘柄別損益', '銘柄を選択すると、損益、ローソク足チャート、売買履歴を確認できます。', '銘柄を選択すると、下に売買履歴が表示されます。'],
  'ko-KR': ['거래 복기', '종목별 손익', '종목을 선택하면 손익, 캔들 차트와 매매 내역을 확인할 수 있습니다.', '종목을 선택하면 아래에 매매 내역이 표시됩니다.'],
  'ru-RU': ['Обзор сделок', 'Прибыль и убыток по инструментам', 'Выберите инструмент, чтобы посмотреть его прибыль и убыток, свечной график и сделки.', 'Выберите инструмент, чтобы посмотреть его сделки ниже.'],
  'vi-VN': ['Xem lại giao dịch', 'Lãi lỗ theo mã', 'Chọn một mã để xem lãi lỗ, biểu đồ nến và lịch sử giao dịch.', 'Chọn mã để xem lịch sử giao dịch bên dưới.'],
  'th-TH': ['ทบทวนการซื้อขาย', 'กำไรขาดทุนรายสินทรัพย์', 'เลือกสินทรัพย์เพื่อดูกำไรขาดทุน กราฟแท่งเทียน และประวัติการซื้อขาย', 'เลือกสินทรัพย์เพื่อดูประวัติการซื้อขายด้านล่าง'],
  'ar-SA': ['مراجعة الصفقات', 'الربح والخسارة حسب الأداة', 'اختر أداة لعرض أرباحها وخسائرها ومخطط الشموع وسجل الصفقات.', 'اختر أداة لعرض صفقاتها أدناه.']
}

const hoverHints = {
  'en-US': 'Hover a candle with trades or tap a buy/sell marker to see price, quantity and amount (fees excluded).',
  'zh-CN': '移到有成交的 K 线或点击买卖点，查看成交价、数量与金额（不含手续费）。',
  'zh-TW': '移到有成交的 K 線或點擊買賣點，查看成交價、數量與金額（不含手續費）。',
  'de-DE': 'Kerze mit Ausführungen oder Handelsmarkierung auswählen: Kurs, Menge und Betrag ohne Gebühren.',
  'fr-FR': 'Survolez une bougie avec exécutions ou touchez un repère : prix, quantité et montant hors frais.',
  'ja-JP': '約定のある足にカーソルを合わせるか売買マーカーをタップすると、価格・数量・金額を表示します（手数料除く）。',
  'ko-KR': '체결 봉에 마우스를 올리거나 매매 표시를 누르면 가격·수량·금액이 표시됩니다(수수료 제외).',
  'ru-RU': 'Наведите на свечу со сделками или нажмите метку: цена, объём и сумма без комиссий.',
  'vi-VN': 'Di chuột lên nến có khớp lệnh hoặc chạm dấu mua/bán để xem giá, lượng và tiền (chưa gồm phí).',
  'th-TH': 'ชี้แท่งที่มีรายการหรือแตะจุดซื้อขายเพื่อดูราคา ปริมาณและมูลค่า (ไม่รวมค่าธรรมเนียม)',
  'ar-SA': 'مرّر فوق شمعة بها صفقات أو اضغط علامة البيع أو الشراء لعرض السعر والكمية والقيمة دون الرسوم.'
}

export default Object.fromEntries(Object.entries(messages).map(([locale, values]) => [
  locale, {
    ...Object.fromEntries(keys.map((key, index) => [`strategyV2.backtest.${key}`, values[index]])),
    'strategyV2.backtest.executionEntry': actions[locale][0],
    'strategyV2.backtest.executionExit': actions[locale][1],
    'strategyV2.backtest.dataCoverage': coverage[locale][0],
    'strategyV2.backtest.viewExclusions': coverage[locale][1],
    'strategyV2.backtest.exclusionReason': coverage[locale][2],
    'strategyV2.backtest.hoverExecutionHint': hoverHints[locale],
    'strategyV2.backtest.tradeReviewOverview': reviewLabels[locale][0],
    'strategyV2.backtest.portfolioReviewOverview': reviewLabels[locale][0],
    'strategyV2.backtest.symbolContribution': reviewLabels[locale][1],
    'strategyV2.backtest.portfolioReviewHint': reviewLabels[locale][2],
    'strategyV2.backtest.symbolContributionHint': reviewLabels[locale][3]
  }
]))
