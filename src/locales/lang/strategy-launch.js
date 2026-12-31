const keys = [
  'strategyCenter.launch.createAndStart',
  'strategyCenter.launch.createdStarting',
  'strategyCenter.launch.createdStarted',
  'strategyCenter.launch.createdStartUnconfirmed',
  'strategyV2.saveFailed',
  'strategyV2.universeNotFound',
  'strategyV2.universeTooLarge',
  'strategyV2.deploymentHistoryUnavailable',
  'strategyV2.livePreflightFailed'
]

const translations = {
  'en-US': [
    'Create and start',
    'Strategy created. Startup is queued; its status will update automatically.',
    'Strategy created and started.',
    'Strategy created, but startup could not be confirmed: {reason}. Check its status and logs before retrying Start; do not create it again.',
    'Could not save the strategy. Check the backend logs for details.',
    'Symbol pool not found. Check its ID and your access.',
    'The symbol pool exceeds the size limit for this frequency.',
    'Pool membership data is unavailable for this date.',
    'Live trading checks failed. Check the account and instruments.'
  ],
  'zh-CN': [
    '创建并启动',
    '策略已创建，正在启动，运行状态会自动更新。',
    '策略已创建并启动。',
    '策略已创建，但尚未确认启动成功：{reason}。请查看运行状态和日志后再尝试启动，无需重复创建。',
    '策略保存失败，请查看后端日志了解原因。',
    '找不到标的池，请核对标的池编号和访问权限。',
    '标的数量超过当前运行周期允许的上限，请缩小范围。',
    '当前日期缺少标的池成分数据。',
    '实盘校验失败，请检查执行账户和交易标的。'
  ],
  'zh-TW': [
    '建立並啟動',
    '策略已建立，正在啟動，執行狀態會自動更新。',
    '策略已建立並啟動。',
    '策略已建立，但尚未確認啟動成功：{reason}。請查看執行狀態與日誌後再嘗試啟動，無需重複建立。',
    '策略儲存失敗，請查看後端日誌瞭解原因。',
    '找不到標的池，請核對標的池編號和存取權限。',
    '標的數量超過目前執行週期的上限，請縮小範圍。',
    '目前日期缺少標的池成分資料。',
    '實盤驗證失敗，請檢查執行帳戶和交易標的。'
  ],
  'ja-JP': [
    '作成して開始',
    '戦略を作成し、起動を受け付けました。状態は自動更新されます。',
    '戦略を作成して開始しました。',
    '戦略は作成されましたが、起動を確認できませんでした：{reason}。状態とログを確認してから開始を再試行してください。再作成は不要です。',
    '戦略を保存できませんでした。バックエンドのログを確認してください。',
    '銘柄プールが見つかりません。IDとアクセス権を確認してください。',
    '銘柄数がこの実行間隔の上限を超えています。',
    'この日付の構成銘柄データがありません。',
    '実取引の検証に失敗しました。口座と銘柄を確認してください。'
  ],
  'ko-KR': [
    '생성 및 시작',
    '전략이 생성되어 시작 대기 중입니다. 상태는 자동으로 갱신됩니다.',
    '전략이 생성되고 시작되었습니다.',
    '전략은 생성되었지만 시작 여부를 확인하지 못했습니다: {reason}. 상태와 로그를 확인한 후 시작을 재시도하세요. 다시 생성하지 마세요.',
    '전략 저장에 실패했습니다. 백엔드 로그를 확인하세요.',
    '종목 풀을 찾을 수 없습니다. ID와 접근 권한을 확인하세요.',
    '종목 수가 이 실행 주기의 한도를 초과합니다.',
    '해당 날짜의 구성 종목 데이터가 없습니다.',
    '실거래 검증에 실패했습니다. 계좌와 종목을 확인하세요.'
  ],
  'de-DE': [
    'Erstellen und starten',
    'Strategie erstellt. Der Start ist vorgemerkt; der Status wird automatisch aktualisiert.',
    'Strategie erstellt und gestartet.',
    'Strategie erstellt, Start jedoch nicht bestätigt: {reason}. Prüfen Sie Status und Protokolle, bevor Sie den Start erneut versuchen. Erstellen Sie die Strategie nicht erneut.',
    'Strategie konnte nicht gespeichert werden. Details stehen im Backend-Protokoll.',
    'Symbolpool nicht gefunden. ID und Zugriffsrechte prüfen.',
    'Zu viele Symbole für dieses Ausführungsintervall.',
    'Für dieses Datum fehlen die Zusammensetzungsdaten des Pools.',
    'Prüfung für den Live-Handel fehlgeschlagen. Konto und Instrumente prüfen.'
  ],
  'fr-FR': [
    'Créer et démarrer',
    'Stratégie créée. Le démarrage est en attente ; le statut sera actualisé automatiquement.',
    'Stratégie créée et démarrée.',
    'Stratégie créée, mais démarrage non confirmé : {reason}. Vérifiez le statut et les journaux avant de réessayer de la démarrer. Ne la créez pas à nouveau.',
    'Échec de l’enregistrement de la stratégie. Consultez les journaux du serveur.',
    'Univers introuvable. Vérifiez son identifiant et vos droits d’accès.',
    'Trop de symboles pour cette fréquence d’exécution.',
    'La composition de l’univers est indisponible à cette date.',
    'La vérification du trading réel a échoué. Vérifiez le compte et les instruments.'
  ],
  'ru-RU': [
    'Создать и запустить',
    'Стратегия создана и ожидает запуска. Статус обновится автоматически.',
    'Стратегия создана и запущена.',
    'Стратегия создана, но запуск не подтверждён: {reason}. Проверьте статус и журналы перед повторным запуском. Не создавайте стратегию заново.',
    'Не удалось сохранить стратегию. Подробности в журнале сервера.',
    'Пул инструментов не найден. Проверьте его ID и права доступа.',
    'Слишком много инструментов для текущего интервала запуска.',
    'Нет данных о составе пула на эту дату.',
    'Проверка для реальной торговли не пройдена. Проверьте счёт и инструменты.'
  ],
  'ar-SA': [
    'إنشاء وتشغيل',
    'تم إنشاء الاستراتيجية ووضع التشغيل في قائمة الانتظار. ستُحدّث الحالة تلقائياً.',
    'تم إنشاء الاستراتيجية وتشغيلها.',
    'تم إنشاء الاستراتيجية، لكن تعذّر تأكيد التشغيل: {reason}. راجع الحالة والسجلات قبل إعادة محاولة التشغيل، ولا تنشئ الاستراتيجية مرة أخرى.',
    'تعذّر حفظ الاستراتيجية. راجع سجلات الخادم لمعرفة السبب.',
    'لم يتم العثور على مجموعة الرموز. تحقّق من المعرّف وصلاحيات الوصول.',
    'يتجاوز عدد الرموز الحد المسموح به لهذا التكرار.',
    'بيانات مكوّنات المجموعة غير متاحة لهذا التاريخ.',
    'فشل التحقق من التداول الفعلي. تحقّق من الحساب والأدوات.'
  ],
  'th-TH': [
    'สร้างและเริ่มทำงาน',
    'สร้างกลยุทธ์แล้ว กำลังรอเริ่มทำงาน สถานะจะอัปเดตอัตโนมัติ',
    'สร้างและเริ่มกลยุทธ์แล้ว',
    'สร้างกลยุทธ์แล้ว แต่ยังยืนยันการเริ่มทำงานไม่ได้: {reason} โปรดตรวจสอบสถานะและบันทึกก่อนลองเริ่มอีกครั้ง ไม่ต้องสร้างซ้ำ',
    'บันทึกกลยุทธ์ไม่สำเร็จ โปรดตรวจสอบบันทึกของเซิร์ฟเวอร์',
    'ไม่พบกลุ่มสินทรัพย์ โปรดตรวจสอบรหัสและสิทธิ์เข้าถึง',
    'จำนวนสินทรัพย์เกินขีดจำกัดสำหรับความถี่นี้',
    'ไม่มีข้อมูลสมาชิกในกลุ่มสำหรับวันที่นี้',
    'การตรวจสอบการซื้อขายจริงล้มเหลว โปรดตรวจสอบบัญชีและสินทรัพย์'
  ],
  'vi-VN': [
    'Tạo và khởi chạy',
    'Đã tạo chiến lược và đưa vào hàng đợi khởi chạy. Trạng thái sẽ tự động cập nhật.',
    'Đã tạo và khởi chạy chiến lược.',
    'Đã tạo chiến lược nhưng chưa xác nhận được việc khởi chạy: {reason}. Hãy kiểm tra trạng thái và nhật ký trước khi thử khởi chạy lại; không tạo lại chiến lược.',
    'Không lưu được chiến lược. Hãy kiểm tra nhật ký máy chủ.',
    'Không tìm thấy nhóm mã. Hãy kiểm tra ID và quyền truy cập.',
    'Số mã vượt quá giới hạn cho tần suất chạy này.',
    'Không có dữ liệu thành phần của nhóm vào ngày này.',
    'Kiểm tra giao dịch thực thất bại. Hãy kiểm tra tài khoản và các mã.'
  ]
}

export default Object.fromEntries(Object.entries(translations).map(([locale, values]) => [
  locale, Object.fromEntries(keys.map((key, index) => [key, values[index]]))
]))
