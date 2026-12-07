const keys = ['title', 'new', 'minimize', 'strategy', 'scope', 'days', 'history', 'readOnly', 'contextHelp', 'welcome', 'welcomeHint', 'prompt.why', 'prompt.adjust', 'prompt.risk', 'placeholder', 'draft', 'reason', 'risk', 'validation', 'rollback', 'version', 'evidence', 'coverage', 'gaps', 'working', 'unavailable', 'failed', 'historyFailed', 'saveFailed', 'limit']
const rows = {
  'zh-TW': [
    'AI 復盤', '新對話', '收起助手', '復盤策略', '分析範圍', '近 {days} 天', '復盤紀錄', '只分析，不改實盤',
    '傳送問題時，會將去識別化的部署程式碼、數值設定、風控邏輯、成交、費用、持倉與日誌提供給所選模型。每輪更新證據，目前設定不代表歷史設定。依實際 Token 用量計費。',
    '這個策略，下一步怎麼調整？', '先釐清盈虧原因，再討論具體改法。可以問整體表現，也可以追問某筆交易。',
    '為什麼賺、為什麼虧？結合具體交易解釋', '優先調整哪裡？說清改法、代價與驗證方式', '檢查程式碼、倉位與停利停損，有哪些風控問題',
    '詢問盈虧原因，或繼續討論具體改法…', '未驗證草案', '調整依據', '風險與保護措施', '如何驗證', '何時放棄或回復', '版本', '本輪證據範圍',
    '已提供成交 {included}/{total} 筆 · 日誌 {logs} 筆', '缺失或不完整的證據', '正在核對策略邏輯與交易證據…',
    'AI 未傳回有效回答，可以繼續提問；如已產生費用，會顯示於下方。', '復盤失敗，問題已還原。如請求逾時，請先查看復盤紀錄再重試。',
    '復盤紀錄載入失敗，請收起後重新開啟助手重試。', '本次回答未儲存，繼續前請建立新對話；策略參數沒有變動。', '本次對話已達 20 輪，請建立新對話繼續。'
  ],
  'de-DE': [
    'Strategieanalyse', 'Neues Gespräch', 'Assistent minimieren', 'Strategie', 'Analysezeitraum', 'Letzte {days} Tage', 'Analyseverlauf', 'Nur Analyse · keine Live-Änderungen',
    'Beim Senden erhält das gewählte Modell bereinigten Strategiecode, numerische Einstellungen, Risikoregeln, Trades, Gebühren, Positionen und Protokolle. Die Daten werden je Antwort aktualisiert. Aktuelle Einstellungen können von historischen abweichen. Abrechnung nach tatsächlicher Token-Nutzung.',
    'Was sollte sich an dieser Strategie ändern?', 'Ergebnisse verstehen, Regeln prüfen und dann Tests auswählen. Fragen Sie nach einzelnen Trades oder der gesamten Strategie.',
    'Warum hat die Strategie Gewinne oder Verluste erzielt? Zeige die Belege.', 'Was sollte ich zuerst ändern? Erkläre Regel, Nachteile und Prüfung.', 'Prüfe Code, Positionsgröße und schützende Ausstiege auf Risiken.',
    'Nach Gewinnen, Verlusten oder konkreten Änderungen fragen…', 'Ungeprüfter Entwurf', 'Begründung', 'Risiken und Schutzmaßnahmen', 'Prüfung', 'Ablehnung oder Rücknahme', 'Strategieversion', 'Datengrundlage',
    'Bereitgestellte Trades: {included}/{total} · Protokolle: {logs}', 'Fehlende oder unvollständige Daten', 'Strategieregeln und Trades werden geprüft…',
    'Die KI hat keine verwertbare Antwort geliefert. Sie können erneut fragen; berechnete Nutzung wird unten angezeigt.', 'Analyse fehlgeschlagen. Ihre Frage wurde wiederhergestellt. Prüfen Sie bei einer Zeitüberschreitung vor einem erneuten Versuch den Verlauf.',
    'Verlauf konnte nicht geladen werden. Schließen und öffnen Sie den Assistenten erneut.', 'Diese Antwort wurde nicht gespeichert. Beginnen Sie ein neues Gespräch; die Strategieeinstellungen wurden nicht geändert.', 'Dieses Gespräch hat 20 Runden erreicht. Beginnen Sie ein neues Gespräch.'
  ],
  'fr-FR': [
    'Bilan de stratégie', 'Nouvelle conversation', 'Réduire l’assistant', 'Stratégie', 'Période analysée', '{days} derniers jours', 'Historique des bilans', 'Analyse seule · aucun changement en réel',
    'L’envoi transmet au modèle choisi le code déployé expurgé, les paramètres numériques, les règles de risque, les transactions, les frais, les positions et les journaux. Les données sont actualisées à chaque réponse. Les paramètres actuels peuvent différer des paramètres historiques. Facturation selon les tokens réellement utilisés.',
    'Que faut-il ajuster dans cette stratégie ?', 'Comprenez les résultats, examinez les règles, puis choisissez les tests. Interrogez une transaction ou toute la stratégie.',
    'Pourquoi cette stratégie a-t-elle gagné ou perdu ? Montre les transactions concernées.', 'Que faut-il ajuster en premier ? Explique la règle, les compromis et la validation.', 'Vérifie les risques du code, du dimensionnement des positions et des sorties de protection.',
    'Posez une question sur les résultats ou un ajustement précis…', 'Brouillon non testé', 'Justification', 'Risques et protections', 'Méthode de validation', 'Critères de rejet ou de retour arrière', 'Version de la stratégie', 'Périmètre des données',
    'Transactions fournies : {included}/{total} · Journaux : {logs}', 'Données absentes ou partielles', 'Vérification des règles et des transactions…',
    'L’IA n’a pas fourni de réponse exploitable. Vous pouvez poser une autre question ; l’utilisation facturée figure ci-dessous.', 'Échec du bilan. Votre question est restaurée. En cas de délai dépassé, vérifiez l’historique avant de réessayer.',
    'Impossible de charger l’historique. Fermez puis rouvrez l’assistant.', 'Cette réponse n’a pas été enregistrée. Ouvrez une nouvelle conversation ; aucun paramètre de stratégie n’a changé.', 'Cette conversation atteint 20 échanges. Ouvrez une nouvelle conversation.'
  ],
  'ja-JP': [
    '戦略レビュー', '新しい会話', 'アシスタントを最小化', '対象戦略', '分析期間', '過去 {days} 日', 'レビュー履歴', '分析のみ・実運用の変更なし',
    '送信時に、機密情報を除いた稼働コード、数値設定、リスクルール、約定、手数料、ポジション、ログを選択したモデルへ渡します。各回答で証拠を更新します。現在と過去の設定は異なる場合があります。実際のトークン使用量で課金します。',
    'この戦略、次に何を変える？', '損益の理由とルールを確認してから、検証する変更を決めましょう。個別の取引についても質問できます。',
    'なぜ利益や損失が出たのか、具体的な取引を根拠に説明して', '最初にどこを調整すべき？変更内容、デメリット、検証方法を教えて', 'コード、ポジションサイズ、保護的な決済にリスク上の問題がないか確認して',
    '損益の理由や具体的な調整について質問…', '未検証の案', '変更の根拠', 'リスクと保護措置', '検証方法', '却下・元に戻す条件', 'バージョン', '今回の証拠範囲',
    '提供した約定：{included}/{total} 件・ログ：{logs} 件', '不足・不完全な証拠', '戦略ルールと取引の根拠を確認中…',
    'AI から有効な回答がありませんでした。再度質問できます。課金済みの使用量は下に表示されます。', 'レビューに失敗し、質問を復元しました。タイムアウトの場合は、再試行前に履歴を確認してください。',
    '履歴を読み込めませんでした。アシスタントを閉じて開き直してください。', '回答を保存できませんでした。新しい会話を開始してください。戦略設定は変更されていません。', '会話が 20 往復に達しました。新しい会話を開始してください。'
  ],
  'ko-KR': [
    '전략 복기', '새 대화', '도우미 최소화', '전략', '분석 기간', '최근 {days}일', '복기 기록', '분석만 수행 · 실거래 변경 없음',
    '질문을 보내면 민감 정보를 제거한 배포 코드, 수치 설정, 위험 규칙, 체결, 수수료, 포지션, 로그가 선택한 모델에 전달됩니다. 답변마다 근거가 갱신되며 현재 설정은 과거와 다를 수 있습니다. 실제 토큰 사용량으로 과금합니다.',
    '이 전략, 무엇부터 조정할까요?', '손익 원인과 규칙을 살펴본 뒤 검증할 변경을 정하세요. 특정 거래나 전체 전략을 질문할 수 있습니다.',
    '왜 수익 또는 손실이 발생했나요? 구체적인 거래 근거로 설명해 주세요.', '무엇부터 조정해야 하나요? 변경할 규칙, 단점, 검증 방법을 알려 주세요.', '코드, 포지션 크기, 보호 청산 규칙의 위험을 점검해 주세요.',
    '손익 원인이나 구체적인 조정을 질문하세요…', '미검증 초안', '조정 근거', '위험과 보호 조치', '검증 방법', '기각하거나 되돌릴 조건', '버전', '이번 근거 범위',
    '제공된 체결: {included}/{total}건 · 로그: {logs}건', '누락되거나 불완전한 근거', '전략 규칙과 거래 근거를 확인하는 중…',
    'AI가 유효한 답변을 반환하지 않았습니다. 다시 질문할 수 있으며 과금된 사용량은 아래 표시됩니다.', '복기에 실패하여 질문을 복원했습니다. 시간 초과인 경우 재시도 전에 기록을 확인하세요.',
    '기록을 불러오지 못했습니다. 도우미를 닫았다가 다시 열어 주세요.', '답변이 저장되지 않았습니다. 새 대화를 시작하세요. 전략 설정은 변경되지 않았습니다.', '대화가 20회에 도달했습니다. 새 대화를 시작하세요.'
  ],
  'ru-RU': [
    'Разбор стратегии', 'Новый диалог', 'Свернуть помощника', 'Стратегия', 'Период анализа', 'Последние {days} дней', 'История разборов', 'Только анализ · без изменений торговли',
    'При отправке выбранная модель получает обезличенный код, числовые настройки, правила риска, сделки, комиссии, позиции и журналы. Данные обновляются для каждого ответа. Текущие настройки могут отличаться от исторических. Оплата по фактическим токенам.',
    'Что стоит изменить в этой стратегии?', 'Разберитесь в результатах и правилах, затем выберите изменения для проверки. Можно спросить об отдельной сделке или всей стратегии.',
    'Почему стратегия заработала или потеряла деньги? Покажи подтверждающие сделки.', 'Что изменить в первую очередь? Объясни правило, недостатки и способ проверки.', 'Проверь код, размер позиций и защитные выходы на риски.',
    'Спросите о прибыли, убытках или конкретном изменении…', 'Непроверенный проект', 'Основание изменения', 'Риски и защитные меры', 'Как проверить', 'Когда отклонить или отменить', 'Версия', 'Объём доказательств',
    'Передано сделок: {included}/{total} · Записей журнала: {logs}', 'Отсутствующие или неполные данные', 'Проверяем правила стратегии и сделки…',
    'ИИ не вернул подходящий ответ. Можно спросить снова; оплаченный расход указан ниже.', 'Разбор не удался. Вопрос восстановлен. При тайм-ауте проверьте историю перед повтором.',
    'Не удалось загрузить историю. Закройте и снова откройте помощника.', 'Ответ не сохранён. Начните новый диалог; настройки стратегии не изменены.', 'Достигнут лимит в 20 раундов. Начните новый диалог.'
  ],
  'th-TH': [
    'ทบทวนกลยุทธ์', 'บทสนทนาใหม่', 'ย่อผู้ช่วย', 'กลยุทธ์', 'ช่วงวิเคราะห์', '{days} วันที่ผ่านมา', 'ประวัติการทบทวน', 'วิเคราะห์เท่านั้น · ไม่แก้การซื้อขายจริง',
    'เมื่อส่งคำถาม โมเดลที่เลือกจะได้รับโค้ดที่ลบข้อมูลลับ การตั้งค่าตัวเลข กฎความเสี่ยง รายการซื้อขาย ค่าธรรมเนียม สถานะถือครอง และบันทึก ระบบอัปเดตหลักฐานในแต่ละคำตอบ การตั้งค่าปัจจุบันอาจต่างจากอดีต คิดค่าบริการตามโทเคนที่ใช้จริง',
    'กลยุทธ์นี้ควรปรับอะไรต่อ?', 'ทำความเข้าใจผลลัพธ์และกฎก่อนเลือกสิ่งที่จะทดสอบ ถามเกี่ยวกับรายการใดรายการหนึ่งหรือทั้งกลยุทธ์ได้',
    'ทำไมกลยุทธ์นี้จึงกำไรหรือขาดทุน? อธิบายจากรายการซื้อขายจริง', 'ควรปรับอะไรก่อน? อธิบายกฎ ผลเสีย และวิธีตรวจสอบ', 'ตรวจสอบความเสี่ยงในโค้ด ขนาดสถานะ และกฎปิดสถานะเพื่อป้องกันความเสียหาย',
    'ถามสาเหตุกำไรขาดทุนหรือแนวทางปรับปรุง…', 'ร่างที่ยังไม่ทดสอบ', 'เหตุผลในการปรับ', 'ความเสี่ยงและมาตรการป้องกัน', 'วิธีตรวจสอบ', 'เงื่อนไขปฏิเสธหรือย้อนกลับ', 'เวอร์ชัน', 'ขอบเขตหลักฐานรอบนี้',
    'รายการที่ส่ง: {included}/{total} · บันทึก: {logs}', 'หลักฐานที่ขาดหรือไม่ครบ', 'กำลังตรวจสอบกฎกลยุทธ์และหลักฐานการซื้อขาย…',
    'AI ไม่ได้ส่งคำตอบที่ใช้ได้ คุณถามใหม่ได้ หากมีค่าบริการจะแสดงด้านล่าง', 'ทบทวนไม่สำเร็จและคืนคำถามแล้ว หากหมดเวลาให้ตรวจสอบประวัติก่อนลองใหม่',
    'โหลดประวัติไม่สำเร็จ กรุณาปิดแล้วเปิดผู้ช่วยใหม่', 'ไม่ได้บันทึกคำตอบนี้ กรุณาเริ่มบทสนทนาใหม่ การตั้งค่ากลยุทธ์ไม่ได้เปลี่ยน', 'บทสนทนานี้ครบ 20 รอบแล้ว กรุณาเริ่มบทสนทนาใหม่'
  ],
  'vi-VN': [
    'Đánh giá chiến lược', 'Cuộc trò chuyện mới', 'Thu gọn trợ lý', 'Chiến lược', 'Khoảng phân tích', '{days} ngày qua', 'Lịch sử đánh giá', 'Chỉ phân tích · không sửa giao dịch thật',
    'Khi gửi câu hỏi, mô hình được chọn nhận mã đã loại bỏ thông tin nhạy cảm, cấu hình số, quy tắc rủi ro, giao dịch, phí, vị thế và nhật ký. Bằng chứng được cập nhật mỗi lượt. Cấu hình hiện tại có thể khác quá khứ. Tính phí theo token thực tế.',
    'Chiến lược này nên điều chỉnh gì tiếp?', 'Hiểu kết quả và kiểm tra quy tắc trước khi chọn thay đổi để thử nghiệm. Bạn có thể hỏi về một giao dịch hoặc toàn bộ chiến lược.',
    'Vì sao chiến lược có lãi hoặc lỗ? Hãy giải thích bằng giao dịch cụ thể.', 'Nên điều chỉnh gì trước? Giải thích quy tắc, đánh đổi và cách kiểm chứng.', 'Kiểm tra rủi ro trong mã, quy mô vị thế và quy tắc thoát bảo vệ.',
    'Hỏi về nguyên nhân lãi lỗ hoặc một điều chỉnh cụ thể…', 'Bản nháp chưa kiểm chứng', 'Cơ sở điều chỉnh', 'Rủi ro và biện pháp bảo vệ', 'Cách kiểm chứng', 'Khi nào bác bỏ hoặc hoàn tác', 'Phiên bản', 'Phạm vi bằng chứng',
    'Giao dịch đã cung cấp: {included}/{total} · Nhật ký: {logs}', 'Bằng chứng thiếu hoặc chưa đầy đủ', 'Đang kiểm tra quy tắc và bằng chứng giao dịch…',
    'AI chưa trả về câu trả lời hợp lệ. Bạn có thể hỏi lại; lượng sử dụng đã tính phí hiển thị bên dưới.', 'Đánh giá thất bại, câu hỏi đã được khôi phục. Nếu hết thời gian, hãy xem lịch sử trước khi thử lại.',
    'Không tải được lịch sử. Hãy đóng rồi mở lại trợ lý.', 'Câu trả lời chưa được lưu. Hãy bắt đầu cuộc trò chuyện mới; cấu hình chiến lược không thay đổi.', 'Đã đạt 20 lượt trao đổi. Hãy bắt đầu cuộc trò chuyện mới.'
  ],
  'ar-SA': [
    'مراجعة الاستراتيجية', 'محادثة جديدة', 'تصغير المساعد', 'الاستراتيجية', 'فترة التحليل', 'آخر {days} يومًا', 'سجل المراجعات', 'تحليل فقط · دون تعديل التداول الفعلي',
    'عند إرسال السؤال يتلقى النموذج المختار الكود المنشور بعد تنقيته من الأسرار، والإعدادات الرقمية، وقواعد المخاطر، والصفقات، والرسوم، والمراكز، والسجلات. تُحدّث الأدلة مع كل إجابة. قد تختلف الإعدادات الحالية عن السابقة. تُحسب الرسوم حسب الاستخدام الفعلي للرموز.',
    'ما التعديل التالي لهذه الاستراتيجية؟', 'افهم النتائج وافحص القواعد ثم حدد ما تريد اختباره. يمكنك السؤال عن صفقة محددة أو الاستراتيجية كاملة.',
    'لماذا حققت الاستراتيجية ربحًا أو خسارة؟ وضّح الأدلة من الصفقات.', 'ما الذي ينبغي تعديله أولًا؟ اشرح القاعدة والسلبيات وطريقة التحقق.', 'افحص مخاطر الكود وحجم المراكز وقواعد الخروج الوقائية.',
    'اسأل عن أسباب الربح والخسارة أو تعديل محدد…', 'مسودة غير مختبرة', 'أساس التعديل', 'المخاطر وإجراءات الحماية', 'كيفية التحقق', 'متى يُرفض التعديل أو يُتراجع عنه', 'الإصدار', 'نطاق الأدلة',
    'الصفقات المقدمة: {included}/{total} · السجلات: {logs}', 'أدلة مفقودة أو غير مكتملة', 'جارٍ فحص قواعد الاستراتيجية وأدلة الصفقات…',
    'لم يُرجع الذكاء الاصطناعي إجابة صالحة. يمكنك السؤال مجددًا؛ ويظهر الاستخدام المدفوع أدناه.', 'فشلت المراجعة وأُعيد السؤال. إذا انتهت المهلة فتحقق من السجل قبل المحاولة مجددًا.',
    'تعذر تحميل السجل. أغلق المساعد وأعد فتحه.', 'لم تُحفظ هذه الإجابة. ابدأ محادثة جديدة؛ لم تتغير إعدادات الاستراتيجية.', 'وصلت المحادثة إلى 20 جولة. ابدأ محادثة جديدة للمتابعة.'
  ]
}

const additions = {
  'zh-TW': ['制定調整後的回測驗證計畫，檢查是否過度擬合', '暫無復盤紀錄'],
  'de-DE': ['Plane einen Backtest zur Prüfung der Änderungen und auf Überanpassung.', 'Noch keine Analysen'],
  'fr-FR': ['Prépare un backtest pour valider les ajustements et détecter le surapprentissage.', 'Aucun bilan pour le moment'],
  'ja-JP': ['調整後のバックテスト計画を立て、過剰適合がないか検証して', 'レビュー履歴はありません'],
  'ko-KR': ['조정 내용을 검증하고 과적합을 점검할 백테스트 계획을 세워 주세요.', '아직 복기 기록이 없습니다'],
  'ru-RU': ['Составь план бэктеста для проверки изменений и переобучения.', 'Разборов пока нет'],
  'th-TH': ['วางแผนทดสอบย้อนหลังเพื่อยืนยันการปรับปรุงและตรวจสอบการปรับให้เข้ากับข้อมูลมากเกินไป', 'ยังไม่มีประวัติการทบทวน'],
  'vi-VN': ['Lập kế hoạch kiểm thử quá khứ để xác minh điều chỉnh và kiểm tra quá khớp.', 'Chưa có lịch sử đánh giá'],
  'ar-SA': ['ضع خطة اختبار تاريخي للتحقق من التعديلات والكشف عن الإفراط في التكيّف.', 'لا توجد مراجعات بعد']
}

export default Object.fromEntries(Object.entries(rows).map(([locale, values]) => [locale, {
  ...Object.fromEntries(keys.map((key, index) => ['reviewChat.' + key, values[index]])),
  'reviewChat.prompt.validate': additions[locale][0],
  'reviewChat.historyEmpty': additions[locale][1]
}]))
