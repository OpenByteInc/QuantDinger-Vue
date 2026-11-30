const en = {
  'settings.universeSync.description': 'Shared system universes used by all users. Manage constituents and visibility, or synchronize supported data sources.',
  'settings.universeSync.add': 'Add universe',
  'settings.universeSync.addTitle': 'Add system universe',
  'settings.universeSync.edit': 'Edit',
  'settings.universeSync.editTitle': 'Edit system universe',
  'settings.universeSync.hide': 'Hide',
  'settings.universeSync.show': 'Show',
  'settings.universeSync.hidden': 'Hidden',
  'settings.universeSync.delete': 'Delete',
  'settings.universeSync.cancel': 'Cancel',
  'settings.universeSync.save': 'Save',
  'settings.universeSync.name': 'Name',
  'settings.universeSync.code': 'Code',
  'settings.universeSync.market': 'Market',
  'settings.universeSync.type': 'Category',
  'settings.universeSync.type.index': 'Index',
  'settings.universeSync.type.etf': 'ETF',
  'settings.universeSync.type.market_cap': 'Market cap',
  'settings.universeSync.type.market': 'Market',
  'settings.universeSync.type.industry': 'Industry',
  'settings.universeSync.type.manual': 'Custom',
  'settings.universeSync.memberEffectiveFrom': 'Constituents effective from',
  'settings.universeSync.memberSymbols': 'Constituent symbols',
  'settings.universeSync.memberPlaceholder': 'AAPL\nMSFT\nNVDA',
  'settings.universeSync.memberHint': 'Enter one symbol per line. Saving preserves earlier history and replaces constituents from the effective date.',
  'settings.universeSync.requiredFields': 'Enter a name, code, and at least one constituent.',
  'settings.universeSync.memberLimit': 'A system universe can contain up to {limit} constituents.',
  'settings.universeSync.saved': 'System universe saved.',
  'settings.universeSync.saveFailed': 'Failed to save the system universe.',
  'settings.universeSync.memberLoadFailed': 'Failed to load universe constituents.',
  'settings.universeSync.shown': 'The universe is now visible.',
  'settings.universeSync.hiddenSuccess': 'The universe is now hidden from new selections.',
  'settings.universeSync.visibilityFailed': 'Failed to change universe visibility.',
  'settings.universeSync.deleteConfirm': 'Delete “{name}” and all of its constituent history?',
  'settings.universeSync.deleted': 'System universe deleted.',
  'settings.universeSync.deleteFailed': 'Failed to delete the system universe.',
  'universe.invalidCode': 'Enter a valid universe code.',
  'universe.codeExists': 'That system universe code is already in use.',
  'universe.invalidVisibility': 'Choose a valid visibility state.'
}

const zhCN = {
  'settings.universeSync.description': '供所有用户共享的系统标的池；可管理成分和显示状态，支持的数据源也可直接同步。',
  'settings.universeSync.add': '新增股票池',
  'settings.universeSync.addTitle': '新增系统股票池',
  'settings.universeSync.edit': '编辑',
  'settings.universeSync.editTitle': '编辑系统股票池',
  'settings.universeSync.hide': '隐藏',
  'settings.universeSync.show': '恢复显示',
  'settings.universeSync.hidden': '已隐藏',
  'settings.universeSync.delete': '删除',
  'settings.universeSync.cancel': '取消',
  'settings.universeSync.save': '保存',
  'settings.universeSync.name': '名称',
  'settings.universeSync.code': '唯一代码',
  'settings.universeSync.market': '市场',
  'settings.universeSync.type': '分类',
  'settings.universeSync.type.index': '指数',
  'settings.universeSync.type.etf': 'ETF',
  'settings.universeSync.type.market_cap': '市值',
  'settings.universeSync.type.market': '市场',
  'settings.universeSync.type.industry': '行业',
  'settings.universeSync.type.manual': '自定义',
  'settings.universeSync.memberEffectiveFrom': '成分生效日期',
  'settings.universeSync.memberSymbols': '股票代码',
  'settings.universeSync.memberPlaceholder': 'AAPL\nMSFT\nNVDA',
  'settings.universeSync.memberHint': '每行一个代码。保存时会保留更早的成分历史，并从生效日期起替换成这里的成分。',
  'settings.universeSync.requiredFields': '请填写名称、唯一代码，并至少输入一个股票代码。',
  'settings.universeSync.memberLimit': '系统股票池最多可包含 {limit} 个标的。',
  'settings.universeSync.saved': '系统股票池已保存。',
  'settings.universeSync.saveFailed': '系统股票池保存失败。',
  'settings.universeSync.memberLoadFailed': '股票池成分加载失败。',
  'settings.universeSync.shown': '股票池已恢复显示。',
  'settings.universeSync.hiddenSuccess': '股票池已隐藏，不再出现在新的选择列表中。',
  'settings.universeSync.visibilityFailed': '股票池显示状态修改失败。',
  'settings.universeSync.deleteConfirm': '确定删除“{name}”及其全部成分历史吗？',
  'settings.universeSync.deleted': '系统股票池已删除。',
  'settings.universeSync.deleteFailed': '系统股票池删除失败。',
  'universe.invalidCode': '请输入有效的股票池代码。',
  'universe.codeExists': '该系统股票池代码已被使用。',
  'universe.invalidVisibility': '请选择有效的显示状态。'
}

const locales = ['ar-SA', 'de-DE', 'en-US', 'fr-FR', 'ja-JP', 'ko-KR', 'ru-RU', 'th-TH', 'vi-VN']
const messages = Object.fromEntries(locales.map(locale => [locale, en]))
messages['zh-CN'] = zhCN
messages['zh-TW'] = zhCN

const sectorNames = {
  'en-US': ['Hang Seng Finance', 'Hang Seng Utilities', 'Hang Seng Properties', 'Hang Seng Commerce & Industry'],
  'zh-CN': ['恒生金融', '恒生公用事业', '恒生地产', '恒生工商业'],
  'zh-TW': ['恒生金融', '恒生公用事業', '恒生地產', '恒生工商業'],
  'ja-JP': ['ハンセン金融', 'ハンセン公益事業', 'ハンセン不動産', 'ハンセン商工業'],
  'ko-KR': ['항셍 금융', '항셍 공익사업', '항셍 부동산', '항셍 상공업'],
  'de-DE': ['Hang Seng Finanzen', 'Hang Seng Versorger', 'Hang Seng Immobilien', 'Hang Seng Handel und Industrie'],
  'fr-FR': ['Hang Seng Secteur financier', 'Hang Seng Services publics', 'Hang Seng Immobilier', 'Hang Seng Commerce et industrie'],
  'ar-SA': ['هانغ سنغ للقطاع المالي', 'هانغ سنغ للمرافق', 'هانغ سنغ للعقارات', 'هانغ سنغ للتجارة والصناعة'],
  'ru-RU': ['Hang Seng: финансы', 'Hang Seng: коммунальные услуги', 'Hang Seng: недвижимость', 'Hang Seng: торговля и промышленность'],
  'th-TH': ['ฮั่งเส็งการเงิน', 'ฮั่งเส็งสาธารณูปโภค', 'ฮั่งเส็งอสังหาริมทรัพย์', 'ฮั่งเส็งพาณิชย์และอุตสาหกรรม'],
  'vi-VN': ['Hang Seng Tài chính', 'Hang Seng Tiện ích', 'Hang Seng Bất động sản', 'Hang Seng Thương mại và công nghiệp']
}
const sectorKeys = ['hkHsiFinance', 'hkHsiUtilities', 'hkHsiProperties', 'hkHsiCommerceIndustry']
const cryptoNames = {
  'en-US': ['Bitcoin & Ethereum', 'Crypto Market Cap Selection 20', 'Crypto Market Cap Selection 50', 'Crypto Top 100 — Volume Selection 30'],
  'zh-CN': ['BTC / ETH 核心池', '加密货币市值精选20', '加密货币市值精选50', '市值前100 · 成交额精选30'],
  'zh-TW': ['BTC / ETH 核心池', '加密貨幣市值精選20', '加密貨幣市值精選50', '市值前100 · 成交額精選30'],
  'ja-JP': ['ビットコイン・イーサリアム', '暗号資産 時価総額上位20選', '暗号資産 時価総額上位50選', '時価総額トップ100の取引高上位30選'],
  'ko-KR': ['비트코인·이더리움', '암호화폐 시가총액 상위 20선', '암호화폐 시가총액 상위 50선', '시가총액 상위 100종 중 거래대금 30선'],
  'de-DE': ['Bitcoin und Ethereum', 'Krypto: 20 nach Marktkapitalisierung', 'Krypto: 50 nach Marktkapitalisierung', 'Krypto-Top-100: 30 nach Handelsvolumen'],
  'fr-FR': ['Bitcoin et Ethereum', 'Crypto : sélection de 20 par capitalisation', 'Crypto : sélection de 50 par capitalisation', 'Top 100 crypto : sélection de 30 par volume'],
  'ar-SA': ['بيتكوين وإيثريوم', 'اختيار 20 عملة حسب القيمة السوقية', 'اختيار 50 عملة حسب القيمة السوقية', 'أعلى 30 حسب حجم التداول من أكبر 100 عملة'],
  'ru-RU': ['Биткоин и Эфириум', 'Криптовалюты: 20 по капитализации', 'Криптовалюты: 50 по капитализации', 'Топ-100: 30 по объёму торгов'],
  'th-TH': ['บิตคอยน์และอีเธอเรียม', 'คริปโตคัดเลือก 20 ตามมูลค่าตลาด', 'คริปโตคัดเลือก 50 ตามมูลค่าตลาด', 'คัดเลือก 30 ตามปริมาณซื้อขายจาก 100 อันดับมูลค่าตลาด'],
  'vi-VN': ['Bitcoin và Ethereum', 'Tiền mã hóa: 20 theo vốn hóa', 'Tiền mã hóa: 50 theo vốn hóa', 'Top 100 vốn hóa: 30 theo khối lượng giao dịch']
}
const cryptoKeys = ['cryptoBtcEth', 'cryptoMarketCap20', 'cryptoMarketCap50', 'cryptoTop100Volume30']
for (const [locale, names] of Object.entries(sectorNames)) {
  messages[locale] = {
    ...messages[locale],
    ...Object.fromEntries(sectorKeys.map((key, index) => [`universe.catalog.${key}`, names[index]])),
    ...Object.fromEntries(cryptoKeys.map((key, index) => [`universe.catalog.${key}`, cryptoNames[locale][index]]))
  }
}

export default messages
