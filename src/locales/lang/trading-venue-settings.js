const en = {
  'settings.field.ENABLED_TRADING_VENUES': 'Brokers and Exchanges',
  'settings.desc.ENABLED_TRADING_VENUES': 'Choose which live-trading connections are available across account management, quick trading, and automated strategies.',
  'settings.venues.title': 'Venue availability',
  'settings.venues.description': 'Turning off a venue removes it from account selection and blocks new manual or automated orders. Saved credentials remain encrypted and can be used again after re-enabling it.',
  'settings.venues.brokers': 'Stock brokers',
  'settings.venues.crypto': 'Crypto exchanges',
  'settings.venues.enabled': 'Enabled',
  'settings.venues.disabled': 'Disabled',
  'settings.venues.name.alpaca': 'Alpaca Markets',
  'settings.venues.name.ibkr': 'Interactive Brokers',
  'settings.venues.name.tiger': 'Tiger Brokers',
  'settings.venues.name.webull': 'Webull',
  'settings.venues.name.binance': 'Binance',
  'settings.venues.name.okx': 'OKX',
  'settings.venues.name.bybit': 'Bybit',
  'settings.venues.name.bitget': 'Bitget',
  'settings.venues.name.gate': 'Gate.io',
  'settings.venues.name.htx': 'HTX',
  'settings.venues.desc.alpaca': 'Direct OpenAPI for US stocks.',
  'settings.venues.desc.ibkr': 'TWS or IB Gateway connection for global markets.',
  'settings.venues.desc.tiger': 'Direct Tiger OpenAPI for US and Hong Kong stocks.',
  'settings.venues.desc.webull': 'Direct Webull OpenAPI for US stocks.',
  'settings.venues.desc.binance': 'Spot and USD-M futures trading.',
  'settings.venues.desc.okx': 'Spot and perpetual trading.',
  'settings.venues.desc.bybit': 'Spot and derivatives trading.',
  'settings.venues.desc.bitget': 'Spot and perpetual trading.',
  'settings.venues.desc.gate': 'Spot, futures, and supported equity products.',
  'settings.venues.desc.htx': 'Spot and derivatives trading.',
  'brokerAccounts.tradingVenueDisabled': 'This broker is disabled in System Settings.',
  'strategyV2.tradingVenueDisabled': 'This broker or exchange is disabled in System Settings.'
}

const zhCN = {
  ...en,
  'settings.field.ENABLED_TRADING_VENUES': '交易所与券商支持',
  'settings.desc.ENABLED_TRADING_VENUES': '选择系统允许使用的实盘连接，统一影响账户管理、闪电交易与自动化策略。',
  'settings.venues.title': '通道开关说明',
  'settings.venues.description': '关闭通道后，它会从账户选择中隐藏，并停止新的手动与自动化下单；已有凭证仍会加密保留，重新开启即可继续使用。',
  'settings.venues.brokers': '股票券商',
  'settings.venues.crypto': '加密交易所',
  'settings.venues.enabled': '已开启',
  'settings.venues.disabled': '已关闭',
  'settings.venues.name.alpaca': 'Alpaca Markets',
  'settings.venues.name.ibkr': 'Interactive Brokers',
  'settings.venues.name.tiger': '老虎证券',
  'settings.venues.name.webull': 'Webull 微牛',
  'settings.venues.desc.alpaca': '美股 Direct OpenAPI 连接。',
  'settings.venues.desc.ibkr': '通过 TWS 或 IB Gateway 连接全球市场。',
  'settings.venues.desc.tiger': '老虎官方 OpenAPI，支持美股与港股。',
  'settings.venues.desc.webull': '微牛官方 OpenAPI，支持美股。',
  'settings.venues.desc.binance': '现货与 U 本位合约交易。',
  'settings.venues.desc.okx': '现货与永续合约交易。',
  'settings.venues.desc.bybit': '现货与衍生品交易。',
  'settings.venues.desc.bitget': '现货与永续合约交易。',
  'settings.venues.desc.gate': '现货、合约及已支持的证券产品。',
  'settings.venues.desc.htx': '现货与衍生品交易。',
  'brokerAccounts.tradingVenueDisabled': '该券商已在系统设置中关闭。',
  'strategyV2.tradingVenueDisabled': '该券商或交易所已在系统设置中关闭。'
}

const zhTW = {
  ...zhCN,
  'settings.field.ENABLED_TRADING_VENUES': '交易所與券商支援',
  'settings.desc.ENABLED_TRADING_VENUES': '選擇系統允許使用的實盤連線，統一影響帳戶管理、閃電交易與自動化策略。',
  'settings.venues.title': '通道開關說明',
  'settings.venues.description': '關閉通道後，它會從帳戶選擇中隱藏，並停止新的手動與自動化下單；已有憑證仍會加密保留，重新開啟即可繼續使用。',
  'settings.venues.brokers': '股票券商',
  'settings.venues.crypto': '加密交易所',
  'settings.venues.enabled': '已開啟',
  'settings.venues.disabled': '已關閉',
  'brokerAccounts.tradingVenueDisabled': '該券商已在系統設定中關閉。',
  'strategyV2.tradingVenueDisabled': '該券商或交易所已在系統設定中關閉。'
}

function gateways ({ title, hint, liveApi, liveQuotes, sandboxApi, sandboxQuotes, apiHelp, quoteHelp, unconfigured, invalid }) {
  return {
    'settings.forthright.title': title,
    'settings.forthright.hint': hint,
    'settings.forthright.unconfigured': unconfigured,
    'settings.field.FORTHRIGHT_LIVE_GATEWAY_URL': liveApi,
    'settings.field.FORTHRIGHT_QUOTE_ADDRESS': liveQuotes,
    'settings.field.FORTHRIGHT_SANDBOX_GATEWAY_URL': sandboxApi,
    'settings.field.FORTHRIGHT_SANDBOX_QUOTE_ADDRESS': sandboxQuotes,
    'settings.desc.FORTHRIGHT_LIVE_GATEWAY_URL': apiHelp,
    'settings.desc.FORTHRIGHT_QUOTE_ADDRESS': quoteHelp,
    'settings.desc.FORTHRIGHT_SANDBOX_GATEWAY_URL': apiHelp,
    'settings.desc.FORTHRIGHT_SANDBOX_QUOTE_ADDRESS': quoteHelp,
    'settings.invalidForthrightGateway': invalid
  }
}

const gatewayCopy = {
  'zh-CN': gateways({
    title: '方德网关',
    hint: '仅填写方德确认的地址。留空沿用默认配置，实盘行情默认未配置，不会使用模拟盘行情。更换交易网关后可能需要重新解锁。',
    liveApi: '实盘交易 API 网关',
    liveQuotes: '实盘 K 线行情网关',
    sandboxApi: '模拟盘交易 API 网关',
    sandboxQuotes: '模拟盘 K 线行情网关',
    apiHelp: '方德交易 API 的 HTTPS 根地址，可带端口，请勿填写路径或参数。',
    quoteHelp: '方德 K 线行情使用主机名和端口，格式为 host:port，无需协议前缀。',
    unconfigured: '未配置 · 主机名:端口',
    invalid: '请使用能解析到公网的域名或公网 IPv4。交易 API 填 HTTPS 根地址，行情填 host:port，实盘和模拟盘地址不能混用。'
  }),
  'zh-TW': gateways({
    title: '方德閘道',
    hint: '僅填寫方德確認的位址。留空沿用預設設定，實盤行情預設未設定，不會使用模擬盤行情。更換交易閘道後可能需要重新解鎖。',
    liveApi: '實盤交易 API 閘道',
    liveQuotes: '實盤 K 線行情閘道',
    sandboxApi: '模擬盤交易 API 閘道',
    sandboxQuotes: '模擬盤 K 線行情閘道',
    apiHelp: '方德交易 API 的 HTTPS 根網址，可含連接埠，請勿填寫路徑或參數。',
    quoteHelp: '方德 K 線行情使用主機名稱和連接埠，格式為 host:port，無需通訊協定前綴。',
    unconfigured: '未設定 · 主機名稱:連接埠',
    invalid: '請使用能解析至公網的網域名稱或公網 IPv4。交易 API 填 HTTPS 根網址，行情填 host:port，實盤和模擬盤位址不能混用。'
  }),
  'en-US': gateways({
    title: 'Forthright gateways',
    hint: 'Use only addresses confirmed by Forthright. Leave blank to keep the defaults. Live quotes have no default gateway and never use the sandbox. Changing a trading gateway may require unlocking again.',
    liveApi: 'Live trading API gateway',
    liveQuotes: 'Live candlestick data gateway',
    sandboxApi: 'Sandbox trading API gateway',
    sandboxQuotes: 'Sandbox candlestick data gateway',
    apiHelp: 'Enter the Forthright HTTPS base URL. A port is optional. Omit paths and query parameters.',
    quoteHelp: 'Enter the Forthright market data address as host:port without a protocol prefix.',
    unconfigured: 'Not configured · host:port',
    invalid: 'Use a domain that resolves to a public address or a public IPv4. Use an HTTPS base URL for trading and host:port for quotes. Keep live and sandbox addresses separate.'
  }),
  'ja-JP': gateways({
    title: 'Forthright ゲートウェイ',
    hint: 'Forthright が確認したアドレスのみ入力してください。空欄では既定の設定を使用します。本番の相場配信は既定で未設定で、デモの配信は使用しません。取引先を変更すると再度ロック解除が必要な場合があります。',
    liveApi: '本番取引 API ゲートウェイ',
    liveQuotes: '本番ローソク足配信ゲートウェイ',
    sandboxApi: 'デモ取引 API ゲートウェイ',
    sandboxQuotes: 'デモローソク足配信ゲートウェイ',
    apiHelp: 'Forthright の HTTPS ベース URL を指定します。ポートは任意です。パスとパラメータは省いてください。',
    quoteHelp: 'Forthright の相場配信先をプロトコルなしの host:port 形式で入力します。',
    unconfigured: '未設定 · host:port',
    invalid: '公開アドレスに名前解決できるドメインまたは公開 IPv4 を使用してください。Forthright の取引には HTTPS ベース URL、相場配信には host:port を指定し、本番用とデモ用を分けてください。'
  }),
  'ko-KR': gateways({
    title: 'Forthright 게이트웨이',
    hint: 'Forthright가 확인한 주소만 입력하세요. 비워 두면 기본 설정을 사용합니다. 실전 시세는 기본 주소가 없으며 모의 시세로 대체되지 않습니다. 거래 게이트웨이를 변경하면 다시 잠금을 해제해야 할 수 있습니다.',
    liveApi: '실전 거래 API 게이트웨이',
    liveQuotes: '실전 캔들 시세 게이트웨이',
    sandboxApi: '모의 거래 API 게이트웨이',
    sandboxQuotes: '모의 캔들 시세 게이트웨이',
    apiHelp: 'Forthright의 HTTPS 기본 URL을 입력하세요. 포트는 선택 사항이며 경로와 매개변수는 제외하세요.',
    quoteHelp: 'Forthright 시세 주소를 프로토콜 없이 host:port 형식으로 입력하세요.',
    unconfigured: '미설정 · host:port',
    invalid: '공인 IP로 확인되는 도메인 또는 공인 IPv4를 사용하세요. Forthright 거래는 HTTPS 기본 URL, 시세는 host:port로 입력하고 실전과 모의 주소를 구분하세요.'
  }),
  'de-DE': gateways({
    title: 'Forthright-Gateways',
    hint: 'Nur von Forthright bestätigte Adressen verwenden. Leere Felder übernehmen die Standardwerte. Für Live-Kurse gibt es keine Standardadresse und keinen Rückgriff auf die Simulation. Nach dem Wechsel des Handels-Gateways kann eine erneute Freischaltung nötig sein.',
    liveApi: 'Live-Handel · API-Gateway',
    liveQuotes: 'Live-Handel · Kerzendaten',
    sandboxApi: 'Simulation · API-Gateway',
    sandboxQuotes: 'Simulation · Kerzendaten',
    apiHelp: 'HTTPS-Basis-URL von Forthright mit optionalem Port, ohne Pfad oder Parameter.',
    quoteHelp: 'Forthright-Kursdaten im Format host:port ohne Protokollpräfix.',
    unconfigured: 'Nicht konfiguriert · host:port',
    invalid: 'Eine öffentlich auflösbare Domain oder öffentliche IPv4 verwenden. Für den Handel die HTTPS-Basis-URL, für Kurse host:port verwenden. Live- und Simulationsadressen getrennt halten.'
  }),
  'fr-FR': gateways({
    title: 'Passerelles Forthright',
    hint: 'Utilisez uniquement les adresses confirmées par Forthright. Les champs vides conservent les réglages par défaut. Les cours réels ne disposent ni d’une adresse par défaut ni d’un relais simulé. Un changement de passerelle de trading peut nécessiter un nouveau déverrouillage.',
    liveApi: 'Trading réel · API de trading',
    liveQuotes: 'Trading réel · cours en chandeliers',
    sandboxApi: 'Simulation · API de trading',
    sandboxQuotes: 'Simulation · cours en chandeliers',
    apiHelp: 'URL de base HTTPS de Forthright avec port facultatif, sans chemin ni paramètres.',
    quoteHelp: 'Adresse des cours Forthright au format host:port sans protocole.',
    unconfigured: 'Non configuré · host:port',
    invalid: 'Utilisez un domaine résolu vers une adresse publique ou une IPv4 publique. Utilisez une URL de base HTTPS pour le trading et host:port pour les cours. Séparez les adresses réelles et simulées.'
  }),
  'ru-RU': gateways({
    title: 'Шлюзы Forthright',
    hint: 'Используйте только адреса, подтверждённые Forthright. Для пустых полей действуют настройки по умолчанию. У реальных котировок нет адреса по умолчанию или подмены демоданными. После смены торгового шлюза может потребоваться повторная разблокировка.',
    liveApi: 'Реальный счёт · торговый API',
    liveQuotes: 'Реальный счёт · свечные данные',
    sandboxApi: 'Демосчёт · торговый API',
    sandboxQuotes: 'Демосчёт · свечные данные',
    apiHelp: 'Базовый адрес Forthright по HTTPS без пути и параметров. Порт необязателен.',
    quoteHelp: 'Адрес котировок Forthright в формате host:port без протокола.',
    unconfigured: 'Не задано · host:port',
    invalid: 'Укажите домен, который разрешается в публичный адрес, или публичный IPv4. Для торговли укажите базовый URL по HTTPS, для котировок — host:port. Разделяйте реальные и демонстрационные адреса.'
  }),
  'ar-SA': gateways({
    title: 'بوابات Forthright',
    hint: 'استخدم فقط العناوين التي تؤكدها Forthright. اترك الحقل فارغًا لاعتماد الإعداد الافتراضي. لا يوجد عنوان افتراضي للأسعار الحقيقية ولا تُستخدم أسعار المحاكاة بدلًا منها. قد يلزم إلغاء القفل مجددًا عند تغيير بوابة التداول.',
    liveApi: 'التداول الحقيقي · بوابة API',
    liveQuotes: 'التداول الحقيقي · بيانات الشموع',
    sandboxApi: 'التداول التجريبي · بوابة API',
    sandboxQuotes: 'التداول التجريبي · بيانات الشموع',
    apiHelp: 'أدخل عنوان HTTPS الأساسي من Forthright مع منفذ اختياري وبدون مسار أو معلمات.',
    quoteHelp: 'أدخل عنوان أسعار Forthright بصيغة host:port بدون بادئة البروتوكول.',
    unconfigured: 'غير مضبوط · host:port',
    invalid: 'استخدم نطاقًا يشير إلى عنوان عام أو عنوان IPv4 عامًا. أدخل عنوان HTTPS الأساسي للتداول وhost:port للأسعار. افصل عناوين التداول الحقيقي عن التجريبي.'
  }),
  'th-TH': gateways({
    title: 'เกตเวย์ Forthright',
    hint: 'ใช้เฉพาะที่อยู่ที่ Forthright ยืนยัน เว้นว่างไว้เพื่อใช้ค่าเริ่มต้น ราคาจริงไม่มีที่อยู่เริ่มต้นและจะไม่ใช้ราคาจำลองแทน เมื่อเปลี่ยนเกตเวย์ซื้อขายอาจต้องปลดล็อกอีกครั้ง',
    liveApi: 'เกตเวย์ API ซื้อขายจริง',
    liveQuotes: 'เกตเวย์ข้อมูลแท่งเทียนจริง',
    sandboxApi: 'เกตเวย์ API ซื้อขายจำลอง',
    sandboxQuotes: 'เกตเวย์ข้อมูลแท่งเทียนจำลอง',
    apiHelp: 'ระบุ URL หลักแบบ HTTPS ของ Forthright โดยระบุพอร์ตได้ ไม่ต้องใส่เส้นทางหรือพารามิเตอร์',
    quoteHelp: 'ใส่ที่อยู่ข้อมูลราคาของ Forthright ในรูปแบบ host:port โดยไม่ต้องใส่โปรโตคอล',
    unconfigured: 'ยังไม่ได้ตั้งค่า · host:port',
    invalid: 'ใช้โดเมนที่แปลงเป็นที่อยู่สาธารณะได้หรือ IPv4 สาธารณะ ใช้ URL หลักแบบ HTTPS สำหรับซื้อขายและ host:port สำหรับข้อมูลราคา แยกที่อยู่จริงกับที่อยู่จำลอง'
  }),
  'vi-VN': gateways({
    title: 'Cổng Forthright',
    hint: 'Chỉ dùng địa chỉ do Forthright xác nhận. Để trống để giữ cấu hình mặc định. Dữ liệu giá thật không có địa chỉ mặc định và không dùng dữ liệu mô phỏng thay thế. Bạn có thể phải mở khóa lại sau khi đổi cổng giao dịch.',
    liveApi: 'Giao dịch thật · cổng API',
    liveQuotes: 'Giao dịch thật · dữ liệu nến',
    sandboxApi: 'Giao dịch mô phỏng · cổng API',
    sandboxQuotes: 'Giao dịch mô phỏng · dữ liệu nến',
    apiHelp: 'Nhập URL gốc HTTPS của Forthright, có thể thêm cổng, không bao gồm đường dẫn hoặc tham số.',
    quoteHelp: 'Nhập địa chỉ dữ liệu giá của Forthright theo dạng host:port, không có giao thức.',
    unconfigured: 'Chưa cấu hình · host:port',
    invalid: 'Dùng tên miền phân giải thành địa chỉ công cộng hoặc IPv4 công cộng. Dùng URL gốc HTTPS cho giao dịch và host:port cho dữ liệu giá. Không dùng chung địa chỉ thật và mô phỏng.'
  })
}

const venueCopy = { 'zh-CN': zhCN, 'zh-TW': zhTW }
export default Object.fromEntries(Object.entries(gatewayCopy).map(([locale, copy]) => [
  locale, { ...(venueCopy[locale] || en), ...copy }
]))
