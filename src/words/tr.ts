// SPDX-License-Identifier: Apache-2.0
import type { Words } from './index.ts'
import { findingInTurkish } from './tr-findings.ts'

const SITE = 'Bu klasörün sitesi yerine kullanılacak site; adı ya da kimliği'
const WEBSITE = 'Web sitesi; adı ya da kimliği'
const YES = 'Sormadan devam eder'
const WAITING = { wait: 'Onaylanıp yayına çıkana kadar bekler', timeout: 'En çok kaç dakika bekleneceği', open: 'Onay sayfasını tarayıcıda açar' }
const NOT_FOUND = {
  website: 'Bu web sitesi artık yok.',
  page: 'Böyle bir sayfa yok ya da aynı adı taşıyan birden çok sayfa var.',
  version: 'Böyle bir sürüm yok.',
  approval: 'Bu bilgisayar bu adla bir şey istemedi.',
}

export const tr: Words = {
  failed: 'Yapılmadı.',
  next: 'Sıradaki:',

  yes: 'Evet',
  no: 'Hayır',

  help: {
    about: 'Terminalden Cliux: eklenti geliştirme, sayfa kodu denetimi, form gönderimi denemesi.',
    usage: 'Kullanım:',
    command: 'komut',
    flags: 'seçenekler',
    flagsTitle: 'Seçenekler',
    commands: 'Komutlar',
    everywhere: 'Her komutla',
    examples: 'Örnekler',
    unless: 'yazılmazsa:',
    more: 'Biri hakkında daha fazlası: cliux <komut> --help',
    shared: { help: 'Komutun yardımını gösterir', json: 'Programlar için tek bir JSON belgesiyle cevap verir', lang: 'Bu dilde konuşur', version: 'Sürümü gösterir', profile: 'Yalnız bu komutta bu hesabınızı kullanır' },
  },

  commands: {
    login: { summary: 'Tarayıcınızda giriş yapar', input: { port: 'Tarayıcınızın geri döneceği port; yazılmazsa boş olan biri' } },
    logout: { summary: 'Bu bilgisayarın girişini kapatır', input: { all: 'Bu bilgisayardaki bütün hesaplar' } },
    whoami: { summary: 'Hangi hesapla girdiğinizi ve nereye erişebildiğinizi gösterir', input: {} },
    'profiles list': { summary: 'Bu bilgisayardaki hesapları listeler', input: {} },
    'profiles use': { summary: 'Sonraki komutların kullanacağı hesabı seçer', input: { name: 'Hesabın adı' } },
    'sites list': { summary: 'Bu bilgisayar için seçtiğiniz siteleri listeler', input: { search: 'Yalnız adında bu geçen siteler ve web siteleri' } },
    link: { summary: 'Bu klasörün hangi web sitesi için olduğunu söyler', input: { site: 'Site; adı ya da kimliği', website: 'Web sitesi; adı ya da kimliği' } },
    status: {
      summary: 'Web sitesi yayında mı, neler henüz yayında değil, gösterir',
      input: { site: SITE, website: WEBSITE, allSites: 'Bu bilgisayarın erişebildiği bütün web siteleri, her biri bir satırda' },
    },
    open: { summary: 'Web sitesini, yönetim panelini ya da düzenleyicisini tarayıcıda açar', input: { what: 'Açılacak yer: console (yönetim paneli), editor (düzenleyici) ya da site', site: SITE, website: WEBSITE } },
    preview: {
      summary: 'Kaydedilmiş hâli, elinde bağlantı olan herkese gösteren bir bağlantı oluşturur',
      input: { page: 'Açılacağı sayfa; adresi ya da adı. Belirtilmezse ana sayfa', days: 'Kaç gün çalışacağı', yes: YES, site: SITE, website: WEBSITE },
    },
    publish: {
      summary: "Kaydedilenlerin yayına çıkmasını ister; onayı Cliux'ta siz verirsiniz",
      input: { ...WAITING, dryRun: 'Yalnız yayına çıkacakları listeler', site: SITE, website: WEBSITE },
    },
    'versions list': { summary: 'Web sitesinin son yayınlarını listeler', input: { site: SITE, website: WEBSITE } },
    rollback: {
      summary: "Eski bir sürümün yeniden yayına çıkmasını ister; onayı Cliux'ta siz verirsiniz",
      input: { version: 'Sürümün numarası; görmek için: cliux versions list', ...WAITING, site: SITE, website: WEBSITE },
    },
    'plugins init': {
      summary: 'Kendi klasöründe yeni bir eklenti başlatır',
      input: { folder: 'Nereye konacağı; yazılmazsa eklentinin adını alır', name: 'Eklentinin adı', kind: 'Ne göstereceği: sayfada bir bileşen, konsolda bir ekran ya da ikisi' },
    },
    'plugins dev': {
      summary: 'Eklentiyi bu bilgisayarda, hesap açmadan dener',
      input: { folder: 'Eklentinin klasörü', port: 'Sayfanın portu; yazılmazsa 4600 ve sonrasındaki ilk boş port', open: 'Sayfayı tarayıcınızda açar' },
    },
    'plugins check': {
      summary: 'Eklentiyi, yükleme sırasındaki kurallarla denetler',
      input: { folder: 'Eklentinin klasörü', slug: "Eklentinin Cliux'taki kimliği", after: 'Yüklediğiniz son sürüm' },
    },
    'plugins pack': {
      summary: 'Eklentiyi denetler ve yükleme için paketler',
      input: { folder: 'Eklentinin klasörü', out: 'Yazılacak zip; belirtilmezse <kimlik>-<sürüm>.zip', slug: "Eklentinin Cliux'taki kimliği", after: 'Yüklediğiniz son sürüm' },
    },
    'code check': {
      summary: 'Sayfa kodunu siteye ulaşmadan denetler',
      input: { folder: 'Sitenin kod klasörü' },
    },
    'webhooks send': {
      summary: 'Bu bilgisayardaki bir programa imzalı deneme gönderimi yollar',
      input: { url: 'Programınızın bu bilgisayardaki adresi', body: 'Örneğin yerine gönderilecek JSON dosyası', dryRun: 'Ne gönderileceğini gösterir, hiçbir şey göndermez' },
    },
    'webhooks verify': {
      summary: 'Size gelen bir gönderimin imzasını denetler',
      input: { signature: 'X-Cliux-Signature başlığında gelen değer', body: 'Gövdenin geldiği hâliyle durduğu dosya; standart girdi için -', tolerance: 'En çok kaç saniyelik olabileceği; 0 yalnız bu saniyeyi kabul eder' },
    },
    doctor: { summary: 'Bu bilgisayarda programa gerekenler var mı diye bakar', input: {} },
    completion: { summary: 'Komutları Tab tuşuyla tamamlayan betiği yazar', input: { shell: 'Kullandığınız kabuk' } },
    commands: { summary: 'Bütün komutları listeler; --json ile girdisi ve çıktısıyla', input: {} },
  },

  usage: {
    unknownCommand: (said) => (said ? `"${said}" diye bir komut yok.` : 'Komut eksik.'),
    groupAlone: (group) => `"${group}" tek başına yetmez, ardından bir komut daha gerekir.`,
    unknownFlag: (flag, close) => `Burada ${flag} diye bir seçenek yok.${close ? ` ${close} mi demek istediniz?` : ''}`,
    flagValue: (flag) => `${flag} için değer eksik ya da bu seçenek değer almıyor.`,
    tooMany: (word) => `"${word}" fazladan yazılmış.`,
    missing: (name) => `${name} eksik.`,
    oneOf: (name, choices) => `${name} şunlardan biri olabilir: ${choices}.`,
    badValue: (name, value) => `"${value}", ${name} için uygun değil.`,
    notTogether: (one, other) => `${one} ile ${other} birlikte kullanılamaz.`,
  },

  refusals: {
    usage: ({ what }) => String(what),
    cancelled: ({ waits }) => (waits ? 'Beklemeyi durdurdunuz. İstenen iş sürüyor; nerede olduğunu cliux status gösterir.' : 'Durdurdunuz. Hiçbir şey değişmedi.'),
    unexpected: ({ report }) => `Programın kendisinde bir hata oldu. Raporu şurada: ${report}. Kimseye gönderilmedi; bize yazarsanız ekleyebilirsiniz.`,
    check_failed: ({ count }) => `Düzeltilecek ${count} şey var.`,
    check_unavailable: ({ why }) => `Denetlenemedi: ${why}`,
    folder_not_empty: ({ folder }) => `${folder} klasörü boş değil. Başka bir klasör adı verin.`,
    folder_missing: ({ folder }) => `${folder} diye bir klasör yok.`,
    cannot_write: ({ file, why }) => `${file} yazılamadı: ${why}`,
    manifest_invalid: ({ why }) => `manifest.json henüz kullanılamıyor: ${why}`,
    port_in_use: ({ port }) => `${port} portunu başka bir program kullanıyor.`,
    not_local: ({ url }) => `${url} bu bilgisayarda değil. Deneme gönderimi yalnız localhost adresine gider.`,
    no_answer: ({ url, why }) => `${url} cevap vermedi: ${why}`,
    receiver_refused: ({ status }) => `Programınız ${status} cevabını verdi. Cliux yalnız 200 ile 299 arasını teslim edilmiş sayar.`,
    signature_mismatch: ({ why }) => String(why),
    not_healthy: ({ names }) => `Düzeltilecekler: ${names}.`,
    not_linked: () => 'Bu klasör henüz bir web sitesine bağlı değil. Bağlayın ya da --site ile adını yazın.',
    linked_elsewhere: ({ file }) => `Bu klasörde başka bir web sitesinin kodu var. Başka bir klasör kullanın ya da önce ${file} dosyasını silin.`,
    project_invalid: ({ file, why }) => `${file} kullanılamıyor: ${why}`,
    site_unconfirmed: ({ site }) => `Bu bilgisayardan "${site}" sitesinde daha önce hiçbir şey değiştirilmedi. Hangi sitenin kastedildiği kesin olsun diye önce klasörünü bağlayın.`,
    not_signed_in: () => 'Burada giriş yapmadınız ya da bu giriş sona erdi.',
    login_cancelled: () => 'Tarayıcıda onay verilmedi, giriş yapılmadı.',
    code_expired: () => 'Tarayıcıdan gelen onay eskimiş ya da daha önce kullanılmış. Yeniden giriş yapın.',
    access_denied: ({ why }) => (why ? String(why) : 'Hesabınızın orada bunu yapma yetkisi yok.'),
    read_only: () => 'Bu bilgisayara yalnız bakma izni verdiniz. Yeniden giriş yapıp değiştirmeye izin verin.',
    place_closed: () => 'Komut satırı orada kapalı. Yerin sahibi, ayarlarındaki komut satırı sayfasından açabilir.',
    place_not_allowed: () => 'Bu girişin oraya erişimi yok. Yeniden giriş yapıp orayı seçin ya da başka hesap kullanın.',
    not_found: ({ what }) => NOT_FOUND[what as keyof typeof NOT_FOUND] ?? 'Adını yazdığınız şey burada yok.',
    not_published: ({ website }) => `${website} henüz yayında değil, açılacak bir şey yok.`,
    nothing_changed: () => 'Kaydedilen her şey zaten yayında. Yayınlanacak bir şey yok.',
    draft_changed: () => 'Siz bakarken bir şey kaydedildi. Görmek için komutu yeniden çalıştırın.',
    plan_required: () => 'Bu sitenin planında yayında olmak yok.',
    version_gone: () => 'O eski sürüm artık saklanmıyor.',
    cannot: ({ message }) => String(message),
    declined: () => "Cliux'ta hayır dediniz, hiçbir şey yapılmadı.",
    not_approved: ({ why }) => `Bu artık onayınızı beklemiyor, hiçbir şey yapılmadı.${why ? ` ${why}` : ''}`,
    publish_failed: ({ why }) => `Yayına çıkmadı. ${why || 'Ziyaretçiler web sitesini eski hâliyle görüyor.'}`,
    wait_timeout: ({ minutes }) => `${minutes} dakika içinde karar verilmedi. Cliux'ta sizi beklemeye devam ediyor.`,
    cli_closed: () => 'Komut satırı şu anda kapalı.',
    upgrade_required: ({ minimum }) => `Bu sürüm artık Cliux için eski. En az gereken sürüm: ${minimum}`,
    rate_limited: ({ seconds }) => `Çok fazla istek.${seconds ? ` ${seconds} saniye sonra yeniden deneyin.` : ' Bir dakika sonra yeniden deneyin.'}`,
    busy: () => 'Orada başka bir komutunuz hâlâ çalışıyor. Biraz sonra yeniden deneyin.',
    offline: ({ why }) => `Cliux'a ulaşılamadı: ${why}`,
    server_away: ({ status }) => `Cliux beklendiği gibi cevap vermedi${status ? ` (${status})` : ''}. Birkaç dakika sonra yeniden deneyin.`,
    outcome_unknown: () => 'Cevap gelmeden bağlantı koptu; iş yapılmış olabilir. Yeniden yapmadan önce bakın.',
    refused: ({ message }) => String(message),
  },

  login: {
    open: 'Tarayıcınızda bu sayfa açılıyor. Bu bilgisayarın nerelere erişebileceğini orada seçin:',
    waits: 'Onayınız bekleniyor. Ctrl+C durdurur.',
    done: (email: string, device: string) => `Giriş yapıldı: ${email}. Bu bilgisayarın Cliux'taki adı: "${device}".`,
    inFile: 'Bu sistemde anahtarlar için ayrı bir yer yok; anahtarınız yalnız sizin okuyabildiğiniz bir dosyada duruyor.',
  },

  logout: {
    done: (profile: string) => `Bu bilgisayardaki giriş kapandı: ${profile}`,
    stillOpen: "Cliux'a haber verilemedi. Bu bilgisayarı oradan da kapatın: https://cliux.com/connect/computers",
  },

  whoami: {
    account: 'Hesap',
    computer: 'Bu bilgisayar',
    key: 'Anahtar',
    profile: 'Buradaki adı',
    may: 'Yapabildiği',
    reads: 'bakmak',
    writes: 'değiştirmek',
    publishes: 'sormadan yayınlamak',
    until: 'Bitiş',
    sites: 'Siteler',
    agencies: 'Ajanslar',
    allSites: 'bütün siteleri',
    itsPlugins: 'eklentileri',
    none: 'yok',
    day: (iso: string) => iso.slice(0, 10).split('-').reverse().join('.'),
  },

  profiles: {
    none: 'Bu bilgisayarda hesap yok. Giriş yapmak için: cliux login',
    unknown: (name: string) => `Bu bilgisayarda böyle bir hesap yok: ${name}`,
    used: (name: string) => `Sonraki komutlar bu hesabı kullanır: ${name}`,
  },

  sites: { none: 'Uyan site yok.', readOnly: 'yalnız bakılabilir', notPublished: 'yayında değil' },

  where: {
    noSites: 'Bu bilgisayara hiçbir site verilmedi. Yeniden giriş yapıp bir site seçin.',
    noWebsite: (site) => `"${site}" sitesinde henüz web sitesi yok.`,
    whichSite: 'Hangi site?',
    whichWebsite: (site) => `"${site}" sitesinin hangi web sitesi?`,
    none: (flag, said) => `${flag}: "${said}" adında bir şey yok.`,
    several: (flag, ids) => `${flag}: bu adı taşıyan birden çok kayıt var. Kimliğini yazın: ${ids}`,
    first: (site, account) => `"${site}" bu bilgisayardan ilk kez değiştirilecek. Hesap: ${account}.`,
    goOn: 'Devam edilsin mi?',
  },

  link: {
    done: (website, site, file) => `Bu klasör artık şu web sitesi için: "${website}" (${site}). ${file} dosyasına yazıldı; dosyalarınızla birlikte saklayın.`,
    readOnly: 'Bu bilgisayar ona yalnız bakabilir.',
  },

  changes: {
    all: (pages) => `tamamı, ${pages} sayfa`,
    page: { new: 'yeni', changed: 'değişti', removed: 'siteden kalkıyor' },
    beside: 'Ayrıca',
    parts: { details: 'ad, açıklama ya da simge', look: 'renkler', header: 'üst bölüm', footer: 'alt bölüm', menu: 'menü', phone: 'telefon çubuğu', social: 'sosyal medya bağlantıları', code: 'kod' },
  },

  status: {
    published: 'Son yayın',
    notLive: 'Yayında olmayan',
    code: 'Kod',
    domains: 'Alan adları',
    waiting: 'Sizi bekleyen',
    nothing: 'yok, hepsi yayında',
    unknown: 'şu anda öğrenilemedi',
    live: 'yayında',
    neverLive: 'henüz yayında değil',
    publishingNow: 'şu anda yayınlanıyor',
    allLive: 'yeni bir şey yok',
    waits: (count) => `${count} değişiklik yayında değil`,
    broken: (count) => `${count} kod dosyası çalışmıyor`,
    brokenAt: (file, line) => `${file}, ${line}. satır: tarayıcı okuyamıyor`,
    toDecide: (count) => `${count} iş sizi bekliyor`,
    domainStates: {
      working: 'bağlı',
      dns: "DNS kayıtları henüz Cliux'u göstermiyor",
      certificate: 'sertifikası hazırlanıyor',
      connecting: 'bağlanıyor',
      error: 'bağlanamadı',
      claimed: 'ödemesi bitene kadar ayrıldı',
      buying: 'satın alınıyor',
      expiring: 'bağlı, süresi yakında doluyor',
      grace: 'süresi doldu, hâlâ yenilenebilir',
      expired: 'süresi doldu',
      moving: 'taşınıyor',
      suspended: 'askıda',
    },
  },

  preview: {
    question: (website, days) => `"${website}" web sitesinin kaydedilmiş hâlini, elinde bağlantı olan herkese ${days} gün gösteren bir bağlantı oluşturulsun mu?`,
    about: (page, until) => `Açıldığı sayfa: "${page}". Son çalıştığı an: ${until}. İçinde kod çalışmaz.`,
  },

  publish: {
    title: (website, site) => `Yayına çıkacaklar: "${website}" (${site})`,
    approve: "Cliux'ta okuyup onaylayın. Onaydan önce hiçbir şey yayına çıkmaz:",
    waits: 'Kararınız bekleniyor. Ctrl+C beklemeyi durdurur, isteği değil.',
    running: 'Yola çıktı. Ziyaretçiler görene kadar bekleniyor.',
    started: (version) => `Sürüm ${version} yola çıktı.`,
    live: (version, address) => `${version === null ? 'Yayında' : `Sürüm ${version} yayında`}.${address ? ` ${address}` : ''}`,
  },

  rollback: { draftStays: 'Kaydedilmiş hâl olduğu gibi kalır; bir sonraki yayın onu geri getirir.' },

  versions: {
    none: 'Hiç yayınlanmadı.',
    current: 'ziyaretçilerin gördüğü',
    running: 'yolda',
    failed: (why) => `yayına çıkmadı. ${why}`,
    what: { publish: 'yayınlandı', rollback: 'geri alındı', unpublish: 'yayından kaldırıldı' },
  },

  init: {
    name: 'Eklentinin adı ne?',
    nameExample: 'Fiyat listesi',
    nameLength: '2 ile 60 harf arası',
    kind: 'Ne göstersin?',
    kinds: { both: 'Sayfada bir bileşen ve onu yönetmek için konsolda bir ekran', widget: 'Sayfada bir bileşen', console: 'Konsolda bir ekran' },
    noSlug: (name) => `"${name}" adından en az 3 harf ya da rakamlık bir kimlik çıkmıyor ya da çıkan kimliği Cliux kendine ayırmış. Başka bir ad seçin.`,
    done: (name, folder) => `${name} hazır, klasörü: ${folder}`,
    next: 'Sıradaki:',
  },

  check: {
    errors: 'Sürümün yüklenmesini engelleyenler',
    warnings: 'İnceleyen kişinin göreceği uyarılar',
    advice: 'Yükleme bunlara bakmaz, ziyaretçi fark eder',
    leftOut: (names) => `Zip'e girmeyenler: ${names}`,
    taken: (name, version, files, kib) => `Yükleme kabul eder: ${name} ${version}, ${files} dosya, ${kib} KiB.`,
    finding: findingInTurkish,
  },

  pack: {
    needsZip: '--out, .zip ile biten bir dosya adı ister.',
    notInside: "Zip'i eklenti klasörünün dışına yazın, yoksa bir sonraki paketin içine girer.",
    otherFile: 'bu adda zip olmayan bir dosya var',
    done: 'Paketlendi:',
  },

  dev: {
    ready: 'Eklentinin adresi:',
    stop: 'Kaydettiğiniz her değişikliği izler. Ctrl+C ile durur.',
    changed: (errors, warnings) => `Değişti. ${errors ? `Düzeltilecek ${errors} şey var.` : 'Yükleme bunu kabul eder.'}${warnings ? ` ${warnings} uyarı var.` : ''}`,
  },

  devPage: {
    surface: 'Ne gösterilsin',
    widget: 'Sayfada',
    console: 'Konsolda',
    width: 'Genişlik',
    computer: 'Bilgisayar',
    phone: 'Telefon',
    reload: 'Yenile',
    broken: 'manifest.json henüz kullanılamıyor',
    settings: 'Ayarlar',
    mode: 'Nerede gösteriliyor',
    modes: { published: 'Yayındaki sitede', editor: 'Editörde', preview: 'Önizlemede' },
    mood: 'Cliux nasıl cevap versin',
    moods: { normal: 'Her zamanki gibi', slow: '3 saniye sonra', silent: 'Hiç cevap vermesin', 'read-only': 'Kişi yalnız bakabiliyor', full: 'Saklama alanı dolu', failing: 'Hata versin' },
    upload: 'Yükleme',
    taken: 'Yükleme bunu kabul eder.',
    errors: 'Yüklenmesini engelleyenler',
    warnings: 'İnceleyenin göreceği uyarılar',
    advice: 'Ziyaretçinin fark edeceği',
    data: 'Saklanan veri',
    noData: 'Henüz yok',
    clearData: 'Hepsini sil',
    log: 'Çağrılar',
    unanswered: 'cevap yok',
    offered: 'Eklenti bir bağlantı öneriyor:',
    close: 'Kapat',
    siteName: 'Örnek site',
  },

  code: {
    errors: 'Düzeltilecekler',
    warnings: 'Göz atmaya değer',
    nothing: 'Burada kod yok.',
    clean: (files) => `${files} dosya, düzeltilecek bir şey yok.`,
    noElements: 'Öğe adları denetlenmedi: bu klasör sitenin sayfalarını bilmiyor.',
    rules: {
      syntax: ({ why }) => `çalışmaz: ${why}`,
      too_large: ({ kb, most }) => `${kb} KB, sınır ${most} KB`,
      module_name: ({ name }) => `"${name}" modül adı olamaz: en çok 60 harf, rakam, nokta, tire ve _; klasör olmaz`,
      secret: ({ whose }) => `içinde anahtar var (${whose}). Sayfanın kodunu her ziyaretçi okuyabilir; anahtarı alındığı yerde silin`,
      import_backend: ({ from }) => `${from} içe aktarılıyor. Sunucudaki kod buradan kullanılamaz`,
      import_unknown: ({ from }) => `${from} içe aktarılıyor. Sayfa yalnız public/ içinden alabilir`,
      import_missing: ({ from }) => `${from} içe aktarılıyor ama böyle bir dosya yok`,
      unknown_call: ({ call }) => `${call} diye bir şey yok`,
      unknown_kind: ({ kind, kinds }) => `$w('${kind}') hiçbir şey bulmaz. Öğe '#adı' diye yazılır, tür şunlardan biridir: ${kinds}`,
      unknown_element: ({ element }) => `kod son alındığında ${element} diye bir öğe yoktu`,
      link: () => 'başka bir dosyaya bağ. Okunmaz ve gönderilmez',
    },
  },

  webhook: {
    needsSecret: (name) => `Bağlantının imza anahtarını ${name} ortam değişkenine koyun. Seçenek olarak hiç alınmaz.`,
    badBody: (file, why) => `${file} kullanılamıyor: ${why}`,
    needsBody: 'Gövdeyi --body <dosya> ile verin ya da boruyla aktarın.',
    tooSlow: (seconds) => `${seconds} saniye içinde cevap gelmedi`,
    sent: (url, status, milliseconds) => `${url} ${milliseconds} ms içinde ${status} cevabını verdi.`,
    valid: (seconds) => `İmza doğru. ${seconds} saniye önce atılmış.`,
    verdicts: {
      valid: '',
      not_a_signature: 'Bu bir Cliux imzası değil. İmza şöyle görünür: t=1767200000,v1=...',
      other_secret_or_body: 'İmza tutmuyor. Ya anahtar başka ya da gövde, gelen gövdenin birebir aynısı değil.',
      too_old: 'İmza doğru ama çok eski. Biri eski bir gönderimi yeniden yolluyor olabilir.',
      from_the_future: 'İmza doğru ama gelecekten. Bu bilgisayarın saatine bakın.',
    },
  },

  doctor: { cliux: 'cliux', node: 'Node', system: 'Sistem', files: 'Programın dosyaları', settings: 'Ayar klasörü', language: 'Dil', terminal: 'Terminal', proxy: 'Vekil sunucu', certificates: 'Ek sertifikalar' },
}
