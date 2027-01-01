const keys = [
  'adminOrders.colOrderNo',
  'adminOrders.colPaymentReference',
  'adminOrders.filterPaymentAll',
  'adminOrders.filterPlanAll',
  'adminOrders.filterFailed',
  'adminOrders.filterCancelled',
  'adminOrders.methodStripe',
  'adminOrders.resetFilters',
  'adminOrders.searchPlaceholderExtended',
  'adminOrders.manualConfirmTitle',
  'adminOrders.loadFailed'
]

const values = {
  'en-US': ['Order No.', 'Payment reference', 'All payment methods', 'All plans', 'Failed', 'Cancelled', 'Card (Stripe)', 'Reset', 'User, email, order no. or payment reference', 'Manual confirm on-chain order', 'Failed to load orders'],
  'zh-CN': ['订单号', '支付凭证', '全部支付方式', '全部套餐', '失败', '已取消', '银行卡（Stripe）', '重置', '搜索用户、邮箱、订单号或支付凭证', '手动确认链上订单', '订单加载失败'],
  'zh-TW': ['訂單編號', '付款憑證', '全部付款方式', '全部方案', '失敗', '已取消', '信用卡（Stripe）', '重設', '搜尋使用者、信箱、訂單編號或付款憑證', '手動確認鏈上訂單', '訂單載入失敗'],
  'ja-JP': ['注文番号', '支払い参照', 'すべての支払い方法', 'すべてのプラン', '失敗', 'キャンセル済み', 'カード（Stripe）', 'リセット', 'ユーザー、メール、注文番号、支払い参照を検索', 'オンチェーン注文を手動確認', '注文の読み込みに失敗しました'],
  'ko-KR': ['주문 번호', '결제 참조', '모든 결제 수단', '모든 요금제', '실패', '취소됨', '카드(Stripe)', '초기화', '사용자, 이메일, 주문 번호 또는 결제 참조 검색', '온체인 주문 수동 확인', '주문을 불러오지 못했습니다'],
  'de-DE': ['Bestellnr.', 'Zahlungsreferenz', 'Alle Zahlungsarten', 'Alle Tarife', 'Fehlgeschlagen', 'Storniert', 'Karte (Stripe)', 'Zurücksetzen', 'Benutzer, E-Mail, Bestellnr. oder Zahlungsreferenz', 'On-Chain-Bestellung manuell bestätigen', 'Bestellungen konnten nicht geladen werden'],
  'fr-FR': ['N° de commande', 'Référence de paiement', 'Tous les moyens de paiement', 'Toutes les offres', 'Échec', 'Annulé', 'Carte (Stripe)', 'Réinitialiser', 'Utilisateur, e-mail, commande ou référence de paiement', 'Confirmer manuellement la commande on-chain', 'Impossible de charger les commandes'],
  'ru-RU': ['№ заказа', 'Платёжная ссылка', 'Все способы оплаты', 'Все тарифы', 'Ошибка', 'Отменён', 'Карта (Stripe)', 'Сбросить', 'Пользователь, почта, № заказа или платёжная ссылка', 'Подтвердить блокчейн-заказ вручную', 'Не удалось загрузить заказы'],
  'th-TH': ['เลขที่คำสั่งซื้อ', 'ข้อมูลอ้างอิงการชำระเงิน', 'วิธีชำระเงินทั้งหมด', 'แพ็กเกจทั้งหมด', 'ล้มเหลว', 'ยกเลิกแล้ว', 'บัตร (Stripe)', 'รีเซ็ต', 'ค้นหาผู้ใช้ อีเมล เลขที่คำสั่งซื้อ หรือข้อมูลอ้างอิง', 'ยืนยันคำสั่งซื้อบนเชนด้วยตนเอง', 'โหลดคำสั่งซื้อไม่สำเร็จ'],
  'vi-VN': ['Mã đơn hàng', 'Tham chiếu thanh toán', 'Tất cả phương thức', 'Tất cả gói', 'Thất bại', 'Đã hủy', 'Thẻ (Stripe)', 'Đặt lại', 'Tìm người dùng, email, mã đơn hoặc tham chiếu thanh toán', 'Xác nhận thủ công đơn hàng on-chain', 'Không thể tải đơn hàng'],
  'ar-SA': ['رقم الطلب', 'مرجع الدفع', 'كل طرق الدفع', 'كل الباقات', 'فشل', 'ملغي', 'بطاقة (Stripe)', 'إعادة تعيين', 'ابحث بالمستخدم أو البريد أو رقم الطلب أو مرجع الدفع', 'تأكيد طلب الشبكة يدويًا', 'تعذر تحميل الطلبات']
}

const creditKeys = [
  'adminOrders.confirmCreditsTitle',
  'adminOrders.confirmCreditsDesc',
  'adminOrders.confirmCreditsOk',
  'adminOrders.confirmCreditsSuccess',
  'adminOrders.retryCredits',
  'adminOrders.retryCreditsWarning',
  'adminOrders.receiptConflict',
  'adminOrders.invalidPurchase'
]

const creditValues = {
  'en-US': [
    'Confirm this credit purchase?',
    'Only credits will be added. Membership and its expiry date will stay unchanged.',
    'Grant credits',
    'Order confirmed. Credits applied.',
    'Retry top-up',
    'Check the user’s credit history for a manual adjustment before retrying. Only proceed if these credits are still missing.',
    'This transaction belongs to another order or differs from the original payment. Check the transaction hash.',
    'The original purchase details are missing or invalid. Check the order before granting anything.'
  ],
  'zh-CN': [
    '确认发放积分？',
    '本次只增加积分，会员状态和到期日保持不变。',
    '确认发放',
    '订单已确认，积分已入账。',
    '补发积分',
    '请先核对用户的积分流水，确认此前没有手工补发。仅在积分确实未到账时继续。',
    '交易哈希已用于其他订单或与原支付记录不一致，请核对。',
    '下单时的商品信息缺失或无效，请先核对原订单。'
  ],
  'zh-TW': [
    '確認發放點數？',
    '本次只增加點數，會員狀態和到期日維持不變。',
    '確認發放',
    '訂單已確認，點數已入帳。',
    '補發點數',
    '請先核對使用者的點數紀錄，確認先前沒有手動補發。僅在點數確實未入帳時繼續。',
    '交易雜湊已用於其他訂單或與原付款紀錄不符，請核對。',
    '下單時的商品資訊缺失或無效，請先核對原訂單。'
  ],
  'ja-JP': [
    'クレジットを付与しますか？',
    'クレジットのみを追加します。会員ステータスと有効期限は変わりません。',
    '付与する',
    '注文を確認し、クレジットを反映しました。',
    '再付与',
    '履歴を確認し、手動で補填済みの場合は中止してください。未反映の場合のみ続行してください。',
    '別の注文で使われた取引か、元の支払いと一致しません。取引ハッシュを確認してください。',
    '購入時の商品情報がないか無効です。元の注文を確認してください。'
  ],
  'ko-KR': [
    '크레딧을 지급할까요?',
    '크레딧만 추가됩니다. 멤버십 상태와 만료일은 변경되지 않습니다.',
    '지급 확인',
    '주문 확인 및 크레딧 지급이 완료되었습니다.',
    '지급 재시도',
    '크레딧 내역에서 수동으로 이미 지급했는지 확인하세요. 미지급 상태일 때만 계속하세요.',
    '다른 주문에 사용되었거나 원래 결제와 일치하지 않습니다. 거래 해시를 확인하세요.',
    '구매 당시 상품 정보가 없거나 잘못되었습니다. 원래 주문을 확인하세요.'
  ],
  'de-DE': [
    'Guthaben gutschreiben?',
    'Nur das Guthaben wird erhöht. Mitgliedschaft und Ablaufdatum bleiben unverändert.',
    'Gutschreiben',
    'Bestellung bestätigt und Guthaben gutgeschrieben.',
    'Erneut prüfen',
    'Prüfen Sie den Verlauf auf manuelle Gutschriften. Fahren Sie nur fort, wenn das Guthaben noch fehlt.',
    'Diese Transaktion gehört zu einer anderen Bestellung oder weicht von der Zahlung ab. Prüfen Sie den Transaktionshash.',
    'Die ursprünglichen Kaufdaten fehlen oder sind ungültig. Prüfen Sie die Bestellung.'
  ],
  'fr-FR': [
    'Confirmer l’ajout de crédits ?',
    'Seuls les crédits seront ajoutés. L’abonnement et sa date d’expiration restent inchangés.',
    'Ajouter les crédits',
    'Commande confirmée et crédits ajoutés.',
    'Réessayer',
    'Vérifiez dans l’historique si les crédits ont déjà été ajoutés manuellement. Continuez uniquement si les crédits manquent encore.',
    'Cette transaction concerne une autre commande ou diffère du paiement d’origine. Vérifiez son empreinte.',
    'Les données d’achat sont absentes ou incorrectes. Vérifiez la commande initiale.'
  ],
  'ru-RU': [
    'Начислить кредиты?',
    'Изменится только баланс кредитов. Статус и срок действия подписки останутся прежними.',
    'Начислить',
    'Заказ подтверждён, кредиты начислены.',
    'Повторить',
    'Проверьте историю ручных начислений. Продолжайте, только если кредиты ещё не поступили.',
    'Транзакция относится к другому заказу или отличается от исходного платежа. Проверьте хеш.',
    'Данные покупки отсутствуют или неверны. Проверьте исходный заказ.'
  ],
  'th-TH': [
    'ยืนยันการเพิ่มเครดิตหรือไม่',
    'ระบบจะเพิ่มเฉพาะเครดิต สถานะสมาชิกและวันหมดอายุจะไม่เปลี่ยนแปลง',
    'เพิ่มเครดิต',
    'ยืนยันคำสั่งซื้อและเพิ่มเครดิตแล้ว',
    'ลองอีกครั้ง',
    'ตรวจสอบประวัติเครดิตว่าเคยเพิ่มให้ด้วยตนเองแล้วหรือไม่ ดำเนินการต่อเมื่อยังไม่ได้รับเครดิตเท่านั้น',
    'ธุรกรรมนี้ใช้กับคำสั่งซื้ออื่นแล้วหรือไม่ตรงกับการชำระเงินเดิม โปรดตรวจสอบแฮชธุรกรรม',
    'ข้อมูลสินค้าเดิมหายไปหรือไม่ถูกต้อง โปรดตรวจสอบคำสั่งซื้อเดิม'
  ],
  'vi-VN': [
    'Xác nhận cộng tín dụng?',
    'Chỉ cộng tín dụng. Trạng thái và ngày hết hạn thành viên không thay đổi.',
    'Cộng tín dụng',
    'Đã xác nhận đơn và cộng tín dụng.',
    'Thử lại',
    'Kiểm tra lịch sử tín dụng để xem đã cộng thủ công chưa. Chỉ tiếp tục khi vẫn chưa nhận được tín dụng.',
    'Giao dịch đã dùng cho đơn khác hoặc không khớp với thanh toán ban đầu. Hãy kiểm tra mã băm.',
    'Thông tin sản phẩm lúc mua bị thiếu hoặc không hợp lệ. Hãy kiểm tra đơn gốc.'
  ],
  'ar-SA': [
    'هل تريد تأكيد إضافة الرصيد؟',
    'سيُضاف الرصيد فقط. لن تتغير حالة العضوية أو تاريخ انتهائها.',
    'إضافة الرصيد',
    'تم تأكيد الطلب وإضافة الرصيد.',
    'إعادة المحاولة',
    'تحقق من سجل الرصيد للتأكد من عدم إضافته يدويًا من قبل. تابع فقط إذا لم يصل الرصيد بعد.',
    'المعاملة مستخدمة لطلب آخر أو لا تطابق الدفعة الأصلية. تحقق من تجزئة المعاملة.',
    'تفاصيل الشراء الأصلية مفقودة أو غير صالحة. تحقق من الطلب الأصلي.'
  ]
}

const messages = {}
for (const [locale, localeValues] of Object.entries(values)) {
  messages[locale] = {}
  keys.forEach((key, index) => {
    messages[locale][key] = localeValues[index]
  })
  creditKeys.forEach((key, index) => {
    messages[locale][key] = creditValues[locale][index]
  })
}

export default messages
