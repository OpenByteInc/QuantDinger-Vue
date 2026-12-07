const copy = {
  'zh-CN': ['图表信号提示音', '试听', '仅此账号在当前浏览器生效。新站内图表信号到达时播放；请保持网页打开并先点击页面，浏览器休眠或静音时可能无法播放。', '已播放提示音', '浏览器暂未允许播放声音，请点击页面后再试听，并检查标签页是否静音。'],
  'zh-TW': ['圖表訊號提示音', '試聽', '僅此帳號在目前瀏覽器生效。新站內圖表訊號抵達時播放；請保持網頁開啟並先點擊頁面，瀏覽器休眠或靜音時可能無法播放。', '已播放提示音', '瀏覽器暫未允許播放聲音，請點擊頁面後再試聽，並檢查分頁是否靜音。'],
  'en-US': ['Chart signal sound', 'Preview', 'Applies to this account in this browser. Plays for new in-app chart signals. Keep the page open and interact with it first; suspended or muted tabs may not play sound.', 'Sound played', 'Audio is unavailable. Click the page and try again, and check that the tab is not muted.'],
  'de-DE': ['Ton für Chartsignale', 'Anhören', 'Gilt für dieses Konto in diesem Browser. Ton bei neuen internen Chartsignalen. Seite geöffnet lassen und zuerst anklicken; pausierte oder stummgeschaltete Tabs spielen möglicherweise keinen Ton ab.', 'Ton abgespielt', 'Audio ist nicht verfügbar. Klicken Sie auf die Seite, versuchen Sie es erneut und prüfen Sie die Stummschaltung.'],
  'fr-FR': ['Son des signaux du graphique', 'Écouter', 'Pour ce compte dans ce navigateur. Son à chaque nouveau signal interne du graphique. Gardez la page ouverte et cliquez dessus ; un onglet suspendu ou muet peut ne pas émettre de son.', 'Son émis', 'Audio indisponible. Cliquez sur la page, réessayez et vérifiez que l’onglet n’est pas muet.'],
  'ja-JP': ['チャートシグナルの通知音', '試聴', 'このブラウザーの現在のアカウントに適用されます。新しいアプリ内チャート通知で再生します。ページを開いたまま一度操作してください。休止中やミュート中は再生できない場合があります。', '通知音を再生しました', '音声を再生できません。ページをクリックして再試行し、タブのミュート設定を確認してください。'],
  'ko-KR': ['차트 신호 알림음', '미리 듣기', '이 브라우저의 현재 계정에 적용됩니다. 새로운 앱 내 차트 신호가 오면 재생합니다. 페이지를 열어 두고 먼저 클릭하세요. 절전 또는 음소거 상태에서는 재생되지 않을 수 있습니다.', '알림음을 재생했습니다', '오디오를 재생할 수 없습니다. 페이지를 클릭한 후 다시 시도하고 탭의 음소거 설정을 확인하세요.'],
  'ru-RU': ['Звук сигналов графика', 'Прослушать', 'Для этой учётной записи в этом браузере. Звук при новых уведомлениях графика. Оставьте страницу открытой и сначала нажмите на неё. При приостановке вкладки или отключении звука воспроизведение может не работать.', 'Звук воспроизведён', 'Звук недоступен. Нажмите на страницу, повторите попытку и проверьте, не отключён ли звук вкладки.'],
  'th-TH': ['เสียงแจ้งเตือนสัญญาณกราฟ', 'ลองฟัง', 'ใช้กับบัญชีนี้ในเบราว์เซอร์นี้ เล่นเสียงเมื่อมีสัญญาณกราฟใหม่ในแอป โปรดเปิดหน้าเว็บไว้และคลิกก่อน แท็บที่พักการทำงานหรือปิดเสียงอาจไม่เล่นเสียง', 'เล่นเสียงแล้ว', 'เล่นเสียงไม่ได้ โปรดคลิกหน้าเว็บแล้วลองใหม่ และตรวจสอบว่าแท็บไม่ได้ปิดเสียง'],
  'vi-VN': ['Âm báo tín hiệu biểu đồ', 'Nghe thử', 'Áp dụng cho tài khoản này trong trình duyệt này. Phát âm khi có tín hiệu biểu đồ mới trong ứng dụng. Giữ trang mở và nhấp vào trang trước; tab bị tạm dừng hoặc tắt tiếng có thể không phát âm.', 'Đã phát âm báo', 'Không thể phát âm. Hãy nhấp vào trang, thử lại và kiểm tra xem tab có bị tắt tiếng không.'],
  'ar-SA': ['صوت إشارات الرسم البياني', 'استماع', 'يسري على هذا الحساب في هذا المتصفح. يصدر صوتًا عند وصول إشارات جديدة داخل التطبيق. أبقِ الصفحة مفتوحة وانقر عليها أولًا؛ قد لا يعمل الصوت عند تعليق علامة التبويب أو كتمها.', 'تم تشغيل الصوت', 'الصوت غير متاح. انقر على الصفحة وحاول مجددًا، وتأكد من عدم كتم صوت علامة التبويب.']
}

const shortLabels = {
  'zh-CN': '提示音',
  'zh-TW': '提示音',
  'en-US': 'Sound',
  'de-DE': 'Ton',
  'fr-FR': 'Son',
  'ja-JP': '通知音',
  'ko-KR': '알림음',
  'ru-RU': 'Звук',
  'th-TH': 'เสียงแจ้งเตือน',
  'vi-VN': 'Âm báo',
  'ar-SA': 'الصوت'
}

export default Object.fromEntries(Object.entries(copy).map(([locale, values]) => [locale, {
  ...Object.fromEntries(['label', 'preview', 'hint', 'played', 'blocked'].map((key, index) => [`notice.signalSound.${key}`, values[index]])),
  'notice.signalSound.shortLabel': shortLabels[locale]
}]))
