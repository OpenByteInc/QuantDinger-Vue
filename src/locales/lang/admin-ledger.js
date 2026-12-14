const keys = ['title', 'spending', 'raw', 'failed', 'reference', 'rawHint']
const labels = {
  'zh-CN': ['积分明细', '消费明细', '全部流水', '积分明细加载失败', '关联编号', 'AI 预留和返还分开记录，预留金额不等于实际消费。'],
  'zh-TW': ['積分明細', '消費明細', '全部紀錄', '無法載入積分明細', '關聯編號', 'AI 預留和退還分開記錄，預留金額不等於實際消費。'],
  'en-US': ['Credit history', 'Spending', 'All transactions', 'Could not load credit history', 'Reference', 'AI holds and releases appear separately. A hold is not the final charge.'],
  'ja-JP': ['クレジット履歴', '利用明細', '全取引', 'クレジット履歴を読み込めませんでした', '参照番号', 'AI の仮押さえと返還は別々に表示されます。仮押さえ額は確定額ではありません。'],
  'ko-KR': ['크레딧 내역', '사용 내역', '전체 거래', '크레딧 내역을 불러올 수 없습니다', '참조 번호', 'AI 예약 및 반환은 별도로 표시됩니다. 예약 금액은 최종 청구액과 다를 수 있습니다.'],
  'de-DE': ['Credit-Verlauf', 'Ausgaben', 'Alle Buchungen', 'Credit-Verlauf konnte nicht geladen werden', 'Referenz', 'KI-Reservierungen und Freigaben sind separat aufgeführt. Reservierungen sind keine endgültigen Kosten.'],
  'fr-FR': ['Historique des crédits', 'Dépenses', 'Toutes les opérations', 'Chargement des crédits impossible', 'Référence', 'Les réservations IA et les restitutions sont séparées. Le montant réservé ne correspond pas au débit final.'],
  'ru-RU': ['История кредитов', 'Расходы', 'Все операции', 'Не удалось загрузить историю кредитов', 'Номер операции', 'Резервы ИИ и возвраты показаны отдельно. Резерв не равен итоговому списанию.'],
  'vi-VN': ['Lịch sử điểm', 'Chi tiêu', 'Mọi giao dịch', 'Không thể tải lịch sử điểm', 'Mã tham chiếu', 'Điểm AI tạm giữ và hoàn lại được ghi riêng. Điểm tạm giữ chưa phải phí cuối cùng.'],
  'ar-SA': ['سجل الرصيد', 'الإنفاق', 'كل العمليات', 'تعذر تحميل سجل الرصيد', 'المرجع', 'تظهر حجوزات الذكاء الاصطناعي والمبالغ المحررة بشكل منفصل. المبلغ المحجوز ليس التكلفة النهائية.'],
  'th-TH': ['ประวัติเครดิต', 'การใช้จ่าย', 'ธุรกรรมทั้งหมด', 'โหลดประวัติเครดิตไม่ได้', 'เลขอ้างอิง', 'การกันและคืนเครดิต AI แสดงแยกกัน ยอดที่กันไว้ไม่ใช่ค่าใช้จ่ายสุดท้าย']
}

const aiLabels = {
  'zh-CN': ['AI 任务', '意图识别'],
  'zh-TW': ['AI 任務', '意圖辨識'],
  'en-US': ['AI task', 'Intent detection'],
  'ja-JP': ['AI タスク', '意図の判定'],
  'ko-KR': ['AI 작업', '의도 파악'],
  'de-DE': ['KI-Aufgabe', 'Absichtserkennung'],
  'fr-FR': ['Tâche IA', 'Détection d’intention'],
  'ru-RU': ['Задача ИИ', 'Распознавание намерения'],
  'vi-VN': ['Tác vụ AI', 'Nhận diện ý định'],
  'ar-SA': ['مهمة ذكاء اصطناعي', 'تحديد النية'],
  'th-TH': ['งาน AI', 'วิเคราะห์เจตนา']
}

export default Object.fromEntries(Object.entries(labels).map(([lang, values]) => [
  lang, {
    ...Object.fromEntries(keys.map((key, index) => [`adminLedger.${key}`, values[index]])),
    'adminLedger.aiTask': aiLabels[lang][0],
    'adminLedger.intent': aiLabels[lang][1]
  }
]))
