const keys = [
  'backtest.equityModelTitle', 'backtest.equityModelHint', 'equityBoardLotMissing',
  'equityActionsUnavailable', 'equityRawDataUnavailable', 'equityFrequencyUnsupported',
  'equityInstrumentUnsupported', 'equityActionUnsupported', 'equityInputInvalid',
  'equityMixedCurrencyUnsupported', 'equityBorrowUnsupported', 'equityDataRateLimited'
]

export const equitySessionMessages = {
  'en-US': 'Market closed; waiting for the next tradable bar',
  'zh-CN': '非交易时段，等待下一根可成交 K 线',
  'zh-TW': '非交易時段，等待下一根可成交 K 線',
  'de-DE': 'Markt geschlossen; wartet auf die nächste handelbare Kerze',
  'fr-FR': 'Marché fermé ; en attente de la prochaine bougie négociable',
  'ja-JP': '取引時間外のため、次の取引可能な足を待機中',
  'ko-KR': '거래 시간 외: 다음 거래 가능한 봉을 기다리는 중',
  'ru-RU': 'Рынок закрыт; ожидание следующей доступной для торговли свечи',
  'vi-VN': 'Ngoài giờ giao dịch; chờ nến tiếp theo có thể khớp lệnh',
  'th-TH': 'นอกเวลาซื้อขาย รอแท่งเทียนถัดไปที่ซื้อขายได้',
  'ar-SA': 'السوق مغلق؛ انتظار الشمعة التالية المتاحة للتداول'
}

export const equityCoverageMessages = {
  'en-US': '{count} members excluded for missing data or insufficient warmup. Results use the remaining universe.',
  'zh-CN': '{count} 个标的因行情或预热数据不足被排除，本次结果仅基于其余标的。',
  'zh-TW': '{count} 個標的因行情或預熱資料不足被排除，本次結果僅基於其餘標的。',
  'de-DE': '{count} Titel wegen fehlender Daten oder unzureichender Vorlaufdaten ausgeschlossen. Ergebnisse gelten für die übrigen Titel.',
  'fr-FR': '{count} instruments exclus faute de données ou d’historique initial suffisant. Les résultats portent sur les instruments restants.',
  'ja-JP': 'データまたは準備期間の履歴不足により{count}銘柄を除外しました。結果は残りの銘柄に基づきます。',
  'ko-KR': '데이터 또는 준비 기간 부족으로 {count}개 종목이 제외되었습니다. 결과는 나머지 종목을 기준으로 합니다.',
  'ru-RU': 'Исключено инструментов: {count}, из-за отсутствия данных или недостаточной истории прогрева. Результаты рассчитаны по остальным.',
  'vi-VN': 'Đã loại {count} mã do thiếu dữ liệu hoặc lịch sử khởi tạo. Kết quả chỉ dựa trên các mã còn lại.',
  'th-TH': 'ตัดออก {count} สินทรัพย์เนื่องจากข้อมูลหรือประวัติช่วงเตรียมไม่เพียงพอ ผลลัพธ์อิงสินทรัพย์ที่เหลือ',
  'ar-SA': 'استُبعد {count} من الأدوات لنقص البيانات أو سجل التهيئة. تستند النتائج إلى الأدوات المتبقية.'
}

const translations = {
  'de-DE': [
    'Aktienrücktest · Handelsregeln und Datengrenzen',
    'Ausführung mit Rohkursen, Signale mit damals bekannten Anpassungen. Losgrößen und A-Aktien-T+1 gelten. HK-Lose können dem heutigen Katalog entsprechen. HK/CN-Steuern sind Schätzungen. US-Regulierungsgebühren, Mindestprovisionen, Quellensteuer, Bezugsrechte und Warteschlangen für Reststücke/Kurslimits fehlen. Offene Dividenden ({receivable}, Kontowährung) zählen zum Eigenkapital, sind ohne Zahltag aber nicht reinvestierbar.',
    'Verifizierte Losgröße fehlt. Instrumentenkatalog synchronisieren.',
    'Rohkurse oder Unternehmensmaßnahmen fehlen. Bereinigte Kurse dürfen nicht zur Ausführung dienen.',
    'Originalkurse fehlen für diesen Zeitraum. Datum oder Datenquelle prüfen.',
    'Das Aktienmodell unterstützt 1m, 5m, 15m, 30m, 1h und 1d.',
    'Die Abwicklungsregeln dieses Instruments werden noch nicht unterstützt.',
    'Nicht unterstützte Unternehmensmaßnahme: Rücktest zur Vermeidung falscher Buchungen angehalten.',
    'Ungültige Aktienregeln oder Unternehmensmaßnahmen.',
    'Aktienmärkte getrennt testen. Währungsumrechnung und gemischte Aktien-/Derivatebücher fehlen.',
    'Das Kassaaktienmodell erfordert Hebel 1. Finanzierung und Margin-Abwicklung fehlen.',
    'Yahoo begrenzt derzeit Datenanfragen. Später erneut versuchen; keine Ausführung mit bereinigten Kursen.'
  ],
  'fr-FR': [
    'Simulation d’actions · règles et limites des données',
    'Exécution aux cours bruts, signaux ajustés selon les événements alors connus. Lots et T+1 des actions A appliqués. Les lots HK peuvent provenir du catalogue actuel. Taxes HK/CN estimées ; frais réglementaires US, commissions minimales, retenues fiscales, droits et files de lots incomplets/limites non simulés. Les dividendes à recevoir ({receivable}, devise du compte) entrent dans la valeur nette mais ne sont pas réinvestis sans date de paiement.',
    'Taille de lot vérifiée manquante. Synchronisez le catalogue.',
    'Cours bruts ou opérations sur titres indisponibles. Les cours ajustés ne permettent pas une exécution fiable.',
    'Cours bruts manquants sur cette période. Vérifiez les dates ou la source.',
    'Le modèle actions accepte 1m, 5m, 15m, 30m, 1h et 1d.',
    'Les règles de règlement de cet instrument ne sont pas prises en charge.',
    'Opération sur titres non prise en charge : simulation arrêtée pour éviter une comptabilisation incorrecte.',
    'Règles de négociation ou opérations sur titres invalides.',
    'Testez chaque marché séparément. Conversion de devises et portefeuille mixte actions/dérivés non pris en charge.',
    'Le modèle au comptant exige un levier de 1. Financement et règlement sur marge non simulés.',
    'Yahoo limite les requêtes. Réessayez plus tard ; les cours ajustés ne remplaceront pas les cours d’exécution.'
  ],
  'ja-JP': [
    '株式バックテスト · 取引規則とデータの制約',
    '約定には未調整価格、シグナルにはその時点で既知の調整を使用します。売買単位とA株のT+1を適用します。香港株の単元は現在の台帳を使用する場合があります。香港・中国の税費用は推計です。米国規制手数料、最低手数料、源泉税、権利割当、端株・値幅制限の待ち行列は未対応です。未払配当（{receivable}、口座通貨）は純資産に含めますが、支払日不明なら再投資できません。',
    '確認済みの売買単位がありません。銘柄台帳を同期してください。',
    '未調整価格または企業行動データを取得できません。調整価格では約定できません。',
    '指定期間の未調整価格が不足しています。期間またはデータ元を確認してください。',
    '株式モデルは1m、5m、15m、30m、1h、1dに対応しています。',
    'この商品の決済規則には未対応です。',
    '未対応の企業行動があるため、誤記帳を防ぐ目的で停止しました。',
    '売買規則または企業行動データが無効です。',
    '市場ごとに検証してください。通貨換算および株式とデリバティブの混合記帳は未対応です。',
    '現物株式モデルはレバレッジ1倍が必要です。融資費用と証拠金決済は未対応です。',
    'Yahooのリクエスト制限中です。後で再試行してください。調整価格を約定価格に代用しません。'
  ],
  'ko-KR': [
    '주식 백테스트 · 거래 규칙 및 데이터 한계',
    '체결에는 원가격, 신호에는 당시 알려진 조정을 사용합니다. 거래 단위와 A주 T+1을 적용합니다. 홍콩 거래 단위는 현재 목록일 수 있습니다. 홍콩/중국 세금은 추정치이며 미국 규제 수수료, 최소 수수료, 원천세, 신주인수권, 단주/가격 제한 대기열은 미지원입니다. 미수 배당금({receivable}, 계좌 통화)은 순자산에 포함되지만 지급일 없이는 재투자할 수 없습니다.',
    '검증된 거래 단위가 없습니다. 종목 목록을 동기화하세요.',
    '원가격 또는 기업행사 데이터가 없습니다. 수정주가로 체결할 수 없습니다.',
    '해당 기간의 원가격이 부족합니다. 날짜 또는 데이터 출처를 확인하세요.',
    '주식 모델은 1m, 5m, 15m, 30m, 1h, 1d를 지원합니다.',
    '이 상품의 결제 규칙은 아직 지원하지 않습니다.',
    '미지원 기업행사로 인해 잘못된 회계 처리를 방지하기 위해 중단했습니다.',
    '거래 규칙 또는 기업행사 데이터가 잘못되었습니다.',
    '시장별로 테스트하세요. 환전과 주식/파생상품 혼합 회계는 미지원입니다.',
    '현물 주식 모델은 레버리지 1배가 필요합니다. 금융 비용과 증거금 결제는 미지원입니다.',
    'Yahoo 요청 제한 중입니다. 나중에 다시 시도하세요. 수정주가를 체결 가격으로 대체하지 않습니다.'
  ],
  'ru-RU': [
    'Бэктест акций · правила и ограничения данных',
    'Исполнение по исходным ценам, сигналы с поправками, известными на тот момент. Учитываются лоты и T+1 акций A. Лоты HK могут браться из текущего каталога. Налоги HK/CN оценочные; сборы регуляторов США, минимальные комиссии, удержания, права и очереди неполных лотов/ценовых лимитов не моделируются. Дивиденды к получению ({receivable}, валюта счёта) входят в капитал, но без даты выплаты недоступны для реинвестирования.',
    'Нет проверенного размера лота. Синхронизируйте каталог.',
    'Нет исходных цен или корпоративных событий. Скорректированные цены нельзя использовать для исполнения.',
    'Недостаточно исходных цен за период. Проверьте даты или источник.',
    'Модель акций поддерживает 1m, 5m, 15m, 30m, 1h и 1d.',
    'Правила расчётов этого инструмента пока не поддерживаются.',
    'Неподдерживаемое корпоративное событие: тест остановлен во избежание ошибок учёта.',
    'Некорректные правила торговли или корпоративные события.',
    'Тестируйте рынки отдельно. Конвертация валют и смешанный учёт акций/деривативов не поддерживаются.',
    'Модель акций требует плечо 1. Финансирование и маржинальные расчёты не моделируются.',
    'Yahoo ограничивает запросы. Повторите позже; скорректированные цены не будут использованы для исполнения.'
  ],
  'vi-VN': [
    'Kiểm thử cổ phiếu · quy tắc và giới hạn dữ liệu',
    'Khớp theo giá gốc, tín hiệu dùng điều chỉnh đã biết tại thời điểm đó. Áp dụng lô và T+1 cho cổ phiếu A. Lô HK có thể dùng danh mục hiện tại. Thuế HK/CN là ước tính; chưa mô phỏng phí quản lý Mỹ, hoa hồng tối thiểu, thuế cổ tức, quyền mua và hàng chờ lô lẻ/giới hạn giá. Cổ tức phải thu ({receivable}, tiền tệ tài khoản) tính vào vốn nhưng không tái đầu tư khi chưa biết ngày trả.',
    'Thiếu kích thước lô đã xác minh. Hãy đồng bộ danh mục.',
    'Thiếu giá gốc hoặc sự kiện doanh nghiệp. Không thể khớp bằng giá điều chỉnh.',
    'Thiếu giá gốc trong khoảng này. Kiểm tra ngày hoặc nguồn dữ liệu.',
    'Mô hình cổ phiếu hỗ trợ 1m, 5m, 15m, 30m, 1h và 1d.',
    'Chưa hỗ trợ quy tắc thanh toán của sản phẩm này.',
    'Có sự kiện doanh nghiệp chưa hỗ trợ; đã dừng để tránh sai sổ sách.',
    'Quy tắc giao dịch hoặc dữ liệu sự kiện doanh nghiệp không hợp lệ.',
    'Kiểm thử riêng từng thị trường. Chưa hỗ trợ đổi tiền và sổ hỗn hợp cổ phiếu/phái sinh.',
    'Mô hình cổ phiếu tiền mặt yêu cầu đòn bẩy 1. Chưa mô phỏng tài trợ và thanh toán ký quỹ.',
    'Yahoo đang giới hạn yêu cầu. Thử lại sau; không thay giá khớp bằng giá điều chỉnh.'
  ],
  'th-TH': [
    'ทดสอบหุ้นย้อนหลัง · กฎและข้อจำกัดข้อมูล',
    'จับคู่ด้วยราคาดิบ ใช้การปรับราคาที่ทราบในเวลานั้นสร้างสัญญาณ บังคับขนาดล็อตและ T+1 ของหุ้น A ล็อตฮ่องกงอาจใช้ข้อมูลปัจจุบัน ภาษี HK/CN เป็นค่าประมาณ ไม่จำลองค่ากำกับดูแลสหรัฐ คอมมิชชันขั้นต่ำ ภาษีหัก ณ ที่จ่าย สิทธิซื้อหุ้น และคิวเศษหุ้น/กรอบราคา เงินปันผลค้างรับ ({receivable} สกุลบัญชี) รวมในมูลค่าสุทธิ แต่ลงทุนซ้ำไม่ได้หากไม่ทราบวันจ่าย',
    'ไม่มีขนาดล็อตที่ยืนยันแล้ว โปรดซิงค์รายการหลักทรัพย์',
    'ไม่มีราคาดิบหรือข้อมูลเหตุการณ์บริษัท จึงจับคู่ด้วยราคาปรับแล้วไม่ได้',
    'ราคาดิบในช่วงนี้ไม่ครบ โปรดตรวจวันที่หรือแหล่งข้อมูล',
    'โมเดลหุ้นรองรับ 1m, 5m, 15m, 30m, 1h และ 1d',
    'ยังไม่รองรับกฎชำระราคาของสินทรัพย์นี้',
    'พบเหตุการณ์บริษัทที่ไม่รองรับ จึงหยุดเพื่อป้องกันการบันทึกผิด',
    'กฎซื้อขายหรือข้อมูลเหตุการณ์บริษัทไม่ถูกต้อง',
    'โปรดทดสอบแยกตลาด ยังไม่รองรับการแลกสกุลเงินและบัญชีหุ้นผสมอนุพันธ์',
    'โมเดลหุ้นเงินสดต้องใช้เลเวอเรจ 1 เท่า ยังไม่จำลองต้นทุนเงินกู้และการชำระแบบมาร์จิน',
    'Yahoo จำกัดคำขออยู่ โปรดลองภายหลัง ระบบจะไม่ใช้ราคาปรับแล้วแทนราคาจับคู่'
  ],
  'ar-SA': [
    'اختبار الأسهم · قواعد التداول وحدود البيانات',
    'التنفيذ بالأسعار الأصلية والإشارات بالتعديلات المعروفة حينها. تُطبق أحجام الدفعات وT+1 للأسهم A. قد تُستخدم أحجام هونغ كونغ الحالية. ضرائب HK/CN تقديرية؛ لا تُحاكى رسوم الجهات الأمريكية والعمولات الدنيا والاقتطاع الضريبي وحقوق الاكتتاب وطوابير الكسور وحدود الأسعار. الأرباح المستحقة ({receivable} بعملة الحساب) تدخل في صافي القيمة ولا يعاد استثمارها دون تاريخ دفع معروف.',
    'حجم الدفعة الموثق غير متوفر. يرجى مزامنة دليل الأدوات.',
    'الأسعار الأصلية أو إجراءات الشركات غير متوفرة. لا يمكن التنفيذ بالأسعار المعدلة.',
    'الأسعار الأصلية ناقصة لهذه الفترة. تحقق من التواريخ أو المصدر.',
    'يدعم نموذج الأسهم الفترات 1m و5m و15m و30m و1h و1d.',
    'قواعد تسوية هذه الأداة غير مدعومة بعد.',
    'إجراء شركة غير مدعوم؛ توقف الاختبار لتجنب القيود المحاسبية الخاطئة.',
    'قواعد التداول أو بيانات إجراءات الشركات غير صالحة.',
    'اختبر كل سوق على حدة. تحويل العملات ودفاتر الأسهم والمشتقات المختلطة غير مدعومة.',
    'يتطلب نموذج الأسهم النقدية رافعة 1. تكاليف التمويل وتسوية الهامش غير محاكية.',
    'يفرض Yahoo حدًا على الطلبات حاليًا. حاول لاحقًا؛ لن تُستخدم الأسعار المعدلة للتنفيذ.'
  ]
}

export default Object.fromEntries(Object.entries(translations).map(([language, values]) => [
  language, Object.fromEntries(keys.map((key, index) => [`strategyV2.${key}`, values[index]]))
]))
