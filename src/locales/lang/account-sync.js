const translations = {
  'de-DE': { positions: 'Positionen aktualisiert {time}', balance: 'Saldo aktualisiert {time}', syncing: 'Synchronisierung…', failed: 'Aktualisierung fehlgeschlagen · letzter Stand bleibt sichtbar', unavailable: 'Synchronisierung fehlgeschlagen · keine Daten verfügbar', waiting: 'Warten auf Kontodaten' },
  'fr-FR': { positions: 'Positions mises à jour à {time}', balance: 'Solde mis à jour à {time}', syncing: 'Synchronisation…', failed: 'Échec de la mise à jour · dernières données conservées', unavailable: 'Échec de la synchronisation · données indisponibles', waiting: 'En attente des données du compte' },
  'ru-RU': { positions: 'Позиции обновлены в {time}', balance: 'Баланс обновлён в {time}', syncing: 'Синхронизация…', failed: 'Ошибка обновления · сохранены последние данные', unavailable: 'Ошибка синхронизации · данные недоступны', waiting: 'Ожидание данных счёта' },
  'th-TH': { positions: 'อัปเดตสถานะเมื่อ {time}', balance: 'อัปเดตยอดคงเหลือเมื่อ {time}', syncing: 'กำลังซิงค์…', failed: 'อัปเดตไม่สำเร็จ · แสดงข้อมูลล่าสุดที่บันทึกไว้', unavailable: 'ซิงค์ไม่สำเร็จ · ข้อมูลไม่พร้อมใช้งาน', waiting: 'กำลังรอข้อมูลบัญชี' },
  'vi-VN': { positions: 'Vị thế cập nhật lúc {time}', balance: 'Số dư cập nhật lúc {time}', syncing: 'Đang đồng bộ…', failed: 'Cập nhật thất bại · giữ dữ liệu lần trước', unavailable: 'Đồng bộ thất bại · không có dữ liệu', waiting: 'Đang chờ dữ liệu tài khoản' },
  'ar-SA': { positions: 'تم تحديث المراكز في {time}', balance: 'تم تحديث الرصيد في {time}', syncing: 'جارٍ المزامنة…', failed: 'تعذر التحديث · يتم عرض آخر بيانات محفوظة', unavailable: 'فشلت المزامنة · البيانات غير متاحة', waiting: 'في انتظار بيانات الحساب' },
  'en-US': { positions: 'Positions updated {time}', balance: 'Balance updated {time}', syncing: 'Syncing…', failed: 'Update failed · last snapshot retained', unavailable: 'Sync failed · data unavailable', waiting: 'Waiting for account data' },
  'zh-CN': { positions: '持仓同步于 {time}', balance: '余额同步于 {time}', syncing: '同步中…', failed: '同步失败 · 保留上次数据', unavailable: '同步失败，数据暂不可用', waiting: '等待账户数据' },
  'zh-TW': { positions: '持倉同步於 {time}', balance: '餘額同步於 {time}', syncing: '同步中…', failed: '同步失敗 · 保留上次資料', unavailable: '同步失敗，資料暫不可用', waiting: '等待帳戶資料' },
  'ja-JP': { positions: 'ポジション更新 {time}', balance: '残高更新 {time}', syncing: '同期中…', failed: '更新失敗 · 前回のデータを表示', unavailable: '同期失敗 · データを取得できません', waiting: '口座データを待機中' },
  'ko-KR': { positions: '포지션 업데이트 {time}', balance: '잔액 업데이트 {time}', syncing: '동기화 중…', failed: '업데이트 실패 · 이전 데이터 유지', unavailable: '동기화 실패 · 데이터를 사용할 수 없습니다', waiting: '계좌 데이터 대기 중' }
}
export default Object.fromEntries(['en-US', 'zh-CN', 'zh-TW', 'de-DE', 'fr-FR', 'ja-JP', 'ko-KR', 'ru-RU', 'th-TH', 'vi-VN', 'ar-SA'].map(lang => [
  lang, Object.fromEntries(Object.entries(translations[lang] || translations['en-US']).map(([key, value]) => ['tradeSync.' + key, value]))
]))
