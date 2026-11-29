const en = {
  'backtestWorkbench.universeAsOf': "Constituents as of {date} (backtest start). Membership may change during the backtest.",
  'backtestWorkbench.universeCurrent': "Current constituents only; this universe does not provide historical membership.",
  'backtestWorkbench.universeUnavailable': "Unable to load constituents. The universe may be unavailable or inaccessible. Please retry.",
  'backtestWorkbench.strategy': 'Strategy',
  'backtestWorkbench.period': 'Research period',
  'backtestWorkbench.capital': 'Initial capital',
  'backtestWorkbench.factor': 'Research factor',
  'backtestWorkbench.advancedSettings': 'Advanced settings',
  'backtestWorkbench.hideSettings': 'Hide settings',
  'strategyV2.backtest.tabs.protectionEventsWithCount': 'Protection events ({count})',
  'strategyV2.backtest.noProtectionEvents': 'No native protection event was triggered in this run.',
  'strategyV2.backtest.executionType': 'Execution type',
  'strategyV2.backtest.protectionTriggerPrice': 'Trigger price',
  'strategyV2.backtest.protectionFillReferencePrice': 'Fill reference',
  'strategyV2.backtest.protectionExitFraction': 'Exit fraction',
  'backtestWorkbench.stage.running': 'Starting research job',
  'backtestWorkbench.stage.preparing': 'Validating strategy contract',
  'backtestWorkbench.stage.loading_market_data': 'Loading and aligning market data',
  'backtestWorkbench.stage.preparing_simulation': 'Preparing execution model',
  'backtestWorkbench.stage.running_simulation': 'Replaying orders and positions',
  'backtestWorkbench.stage.building_report': 'Building risk and performance report',
  'backtestWorkbench.stage.persisting_result': 'Saving the audited result',
  'backtestWorkbench.stage.completed': 'Backtest complete',
  'backtestWorkbench.stage.succeeded': 'Backtest complete'
}

const zhCN = {
  'backtestWorkbench.universeAsOf': "截至 {date}（回测起始日）的成分股，回测期间成分可能变化。",
  'backtestWorkbench.universeCurrent': "仅展示当前成分；该标的池不提供历史成分。",
  'backtestWorkbench.universeUnavailable': "无法加载成分股，标的池可能已不可用或无访问权限，请重试。",
  'backtestWorkbench.strategy': '策略',
  'backtestWorkbench.period': '研究区间',
  'backtestWorkbench.capital': '初始资金',
  'backtestWorkbench.factor': '研究因子',
  'backtestWorkbench.advancedSettings': '高级设置',
  'backtestWorkbench.hideSettings': '收起设置',
  'strategyV2.backtest.tabs.protectionEventsWithCount': '保护事件（{count}）',
  'strategyV2.backtest.noProtectionEvents': '本次回测没有触发原生保护条件。',
  'strategyV2.backtest.executionType': '执行类型',
  'strategyV2.backtest.protectionTriggerPrice': '触发价格',
  'strategyV2.backtest.protectionFillReferencePrice': '成交参考价',
  'strategyV2.backtest.protectionExitFraction': '退出比例',
  'backtestWorkbench.stage.running': '正在启动研究任务',
  'backtestWorkbench.stage.preparing': '正在校验策略契约',
  'backtestWorkbench.stage.loading_market_data': '正在加载并对齐行情数据',
  'backtestWorkbench.stage.preparing_simulation': '正在准备成交模型',
  'backtestWorkbench.stage.running_simulation': '正在逐根回放订单与持仓',
  'backtestWorkbench.stage.building_report': '正在生成收益与风险报告',
  'backtestWorkbench.stage.persisting_result': '正在保存审计结果',
  'backtestWorkbench.stage.completed': '回测已完成',
  'backtestWorkbench.stage.succeeded': '回测已完成'
}

const zhTW = {
  'backtestWorkbench.universeAsOf': "截至 {date}（回測起始日）的成分股，回測期間成分可能變化。",
  'backtestWorkbench.universeCurrent': "僅顯示目前成分；此標的池不提供歷史成分。",
  'backtestWorkbench.universeUnavailable': "無法載入成分股，標的池可能已不可用或無存取權限，請重試。",
  'backtestWorkbench.strategy': '策略',
  'backtestWorkbench.period': '研究區間',
  'backtestWorkbench.capital': '初始資金',
  'backtestWorkbench.factor': '研究因子',
  'backtestWorkbench.advancedSettings': '進階設定',
  'backtestWorkbench.hideSettings': '收起設定',
  'strategyV2.backtest.tabs.protectionEventsWithCount': '保護事件（{count}）',
  'strategyV2.backtest.noProtectionEvents': '本次回測沒有觸發原生保護條件。',
  'strategyV2.backtest.executionType': '執行類型',
  'strategyV2.backtest.protectionTriggerPrice': '觸發價格',
  'strategyV2.backtest.protectionFillReferencePrice': '成交參考價',
  'strategyV2.backtest.protectionExitFraction': '退出比例',
  'backtestWorkbench.stage.running': '正在啟動研究任務',
  'backtestWorkbench.stage.preparing': '正在驗證策略契約',
  'backtestWorkbench.stage.loading_market_data': '正在載入並對齊行情資料',
  'backtestWorkbench.stage.preparing_simulation': '正在準備成交模型',
  'backtestWorkbench.stage.running_simulation': '正在逐根回放訂單與持倉',
  'backtestWorkbench.stage.building_report': '正在產生收益與風險報告',
  'backtestWorkbench.stage.persisting_result': '正在儲存稽核結果',
  'backtestWorkbench.stage.completed': '回測已完成',
  'backtestWorkbench.stage.succeeded': '回測已完成'
}

const ar = {
  'backtestWorkbench.universeAsOf': "المكونات بتاريخ {date} (بداية الاختبار). قد تتغير خلال الاختبار.",
  'backtestWorkbench.universeCurrent': "المكونات الحالية فقط؛ لا توفر هذه المجموعة مكونات تاريخية.",
  'backtestWorkbench.universeUnavailable': "تعذر تحميل المكونات. قد تكون المجموعة غير متاحة أو لا تملك صلاحية الوصول. أعد المحاولة.",
  'strategyV2.backtest.tabs.protectionEventsWithCount': 'أحداث الحماية ({count})',
  'strategyV2.backtest.noProtectionEvents': 'لم يتم تفعيل أي حدث حماية أصلي في هذه الجولة.',
  'strategyV2.backtest.executionType': 'نوع التنفيذ',
  'strategyV2.backtest.protectionTriggerPrice': 'سعر التفعيل',
  'strategyV2.backtest.protectionFillReferencePrice': 'السعر المرجعي للتنفيذ',
  'strategyV2.backtest.protectionExitFraction': 'نسبة الخروج'
}

const de = {
  'backtestWorkbench.universeAsOf': "Bestandteile am {date} (Backtest-Beginn). Die Zusammensetzung kann sich während des Backtests ändern.",
  'backtestWorkbench.universeCurrent': "Nur aktuelle Bestandteile; dieses Universum bietet keine historischen Zusammensetzungen.",
  'backtestWorkbench.universeUnavailable': "Bestandteile konnten nicht geladen werden. Das Universum ist möglicherweise nicht verfügbar oder zugänglich. Bitte erneut versuchen.",
  'strategyV2.backtest.tabs.protectionEventsWithCount': 'Schutzereignisse ({count})',
  'strategyV2.backtest.noProtectionEvents': 'In diesem Lauf wurde kein natives Schutzereignis ausgelöst.',
  'strategyV2.backtest.executionType': 'Ausführungstyp',
  'strategyV2.backtest.protectionTriggerPrice': 'Auslösepreis',
  'strategyV2.backtest.protectionFillReferencePrice': 'Ausführungsreferenz',
  'strategyV2.backtest.protectionExitFraction': 'Ausstiegsanteil'
}

const fr = {
  'backtestWorkbench.universeAsOf': "Composition au {date} (début du backtest). Elle peut évoluer pendant le backtest.",
  'backtestWorkbench.universeCurrent': "Composition actuelle uniquement ; cet univers ne fournit pas de composition historique.",
  'backtestWorkbench.universeUnavailable': "Impossible de charger la composition. Cet univers peut être indisponible ou inaccessible. Réessayez.",
  'strategyV2.backtest.tabs.protectionEventsWithCount': 'Événements de protection ({count})',
  'strategyV2.backtest.noProtectionEvents': "Aucun événement de protection natif n'a été déclenché pendant ce test.",
  'strategyV2.backtest.executionType': "Type d'exécution",
  'strategyV2.backtest.protectionTriggerPrice': 'Prix de déclenchement',
  'strategyV2.backtest.protectionFillReferencePrice': "Référence d'exécution",
  'strategyV2.backtest.protectionExitFraction': 'Part de sortie'
}

const ja = {
  'backtestWorkbench.universeAsOf': "{date}（バックテスト開始日）時点の構成銘柄です。期間中に構成が変わる場合があります。",
  'backtestWorkbench.universeCurrent': "現在の構成銘柄のみです。このユニバースは過去の構成を提供していません。",
  'backtestWorkbench.universeUnavailable': "構成銘柄を読み込めません。ユニバースが利用できないか、アクセス権限がありません。再試行してください。",
  'strategyV2.backtest.tabs.protectionEventsWithCount': '保護イベント（{count}）',
  'strategyV2.backtest.noProtectionEvents': 'この実行ではネイティブ保護イベントは発動しませんでした。',
  'strategyV2.backtest.executionType': '約定タイプ',
  'strategyV2.backtest.protectionTriggerPrice': 'トリガー価格',
  'strategyV2.backtest.protectionFillReferencePrice': '約定参照価格',
  'strategyV2.backtest.protectionExitFraction': '決済比率'
}

const ko = {
  'backtestWorkbench.universeAsOf': "{date}(백테스트 시작일) 기준 구성 종목입니다. 백테스트 중 구성이 변경될 수 있습니다.",
  'backtestWorkbench.universeCurrent': "현재 구성 종목만 표시합니다. 이 유니버스는 과거 구성 정보를 제공하지 않습니다.",
  'backtestWorkbench.universeUnavailable': "구성 종목을 불러올 수 없습니다. 유니버스를 사용할 수 없거나 접근 권한이 없을 수 있습니다. 다시 시도하세요.",
  'strategyV2.backtest.tabs.protectionEventsWithCount': '보호 이벤트 ({count})',
  'strategyV2.backtest.noProtectionEvents': '이번 실행에서는 네이티브 보호 이벤트가 발동되지 않았습니다.',
  'strategyV2.backtest.executionType': '체결 유형',
  'strategyV2.backtest.protectionTriggerPrice': '발동 가격',
  'strategyV2.backtest.protectionFillReferencePrice': '체결 기준가',
  'strategyV2.backtest.protectionExitFraction': '청산 비율'
}

const ru = {
  'backtestWorkbench.universeAsOf': "Состав на {date} (начало бэктеста). В ходе бэктеста состав может меняться.",
  'backtestWorkbench.universeCurrent': "Только текущий состав; исторический состав для этой вселенной недоступен.",
  'backtestWorkbench.universeUnavailable': "Не удалось загрузить состав. Вселенная может быть недоступна или у вас нет прав доступа. Повторите попытку.",
  'strategyV2.backtest.tabs.protectionEventsWithCount': 'События защиты ({count})',
  'strategyV2.backtest.noProtectionEvents': 'В этом прогоне встроенные события защиты не срабатывали.',
  'strategyV2.backtest.executionType': 'Тип исполнения',
  'strategyV2.backtest.protectionTriggerPrice': 'Цена срабатывания',
  'strategyV2.backtest.protectionFillReferencePrice': 'Ориентир исполнения',
  'strategyV2.backtest.protectionExitFraction': 'Доля выхода'
}

const th = {
  'backtestWorkbench.universeAsOf': "องค์ประกอบ ณ {date} (วันเริ่มทดสอบย้อนหลัง) อาจเปลี่ยนแปลงระหว่างการทดสอบ",
  'backtestWorkbench.universeCurrent': "แสดงเฉพาะองค์ประกอบปัจจุบัน กลุ่มนี้ไม่มีข้อมูลองค์ประกอบย้อนหลัง",
  'backtestWorkbench.universeUnavailable': "โหลดองค์ประกอบไม่ได้ กลุ่มอาจไม่พร้อมใช้งานหรือไม่มีสิทธิ์เข้าถึง โปรดลองอีกครั้ง",
  'strategyV2.backtest.tabs.protectionEventsWithCount': 'เหตุการณ์ป้องกัน ({count})',
  'strategyV2.backtest.noProtectionEvents': 'ไม่มีเหตุการณ์ป้องกันแบบเนทีฟถูกเรียกใช้ในการทดสอบครั้งนี้',
  'strategyV2.backtest.executionType': 'ประเภทการดำเนินการ',
  'strategyV2.backtest.protectionTriggerPrice': 'ราคาทริกเกอร์',
  'strategyV2.backtest.protectionFillReferencePrice': 'ราคาอ้างอิงการจับคู่',
  'strategyV2.backtest.protectionExitFraction': 'สัดส่วนการออก'
}

const vi = {
  'backtestWorkbench.universeAsOf': "Thành phần tại {date} (ngày bắt đầu kiểm thử). Thành phần có thể thay đổi trong quá trình kiểm thử.",
  'backtestWorkbench.universeCurrent': "Chỉ hiển thị thành phần hiện tại; tập hợp này không cung cấp thành phần lịch sử.",
  'backtestWorkbench.universeUnavailable': "Không thể tải thành phần. Tập hợp có thể không khả dụng hoặc bạn không có quyền truy cập. Vui lòng thử lại.",
  'strategyV2.backtest.tabs.protectionEventsWithCount': 'Sự kiện bảo vệ ({count})',
  'strategyV2.backtest.noProtectionEvents': 'Không có sự kiện bảo vệ gốc nào được kích hoạt trong lần chạy này.',
  'strategyV2.backtest.executionType': 'Loại thực thi',
  'strategyV2.backtest.protectionTriggerPrice': 'Giá kích hoạt',
  'strategyV2.backtest.protectionFillReferencePrice': 'Giá tham chiếu khớp lệnh',
  'strategyV2.backtest.protectionExitFraction': 'Tỷ lệ thoát'
}

const messages = {
  'en-US': en,
  'zh-CN': zhCN,
  'zh-TW': zhTW,
  'ar-SA': { ...en, ...ar },
  'de-DE': { ...en, ...de },
  'fr-FR': { ...en, ...fr },
  'ja-JP': { ...en, ...ja },
  'ko-KR': { ...en, ...ko },
  'ru-RU': { ...en, ...ru },
  'th-TH': { ...en, ...th },
  'vi-VN': { ...en, ...vi }
}

export default messages
