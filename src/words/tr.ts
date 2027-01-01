// SPDX-License-Identifier: Apache-2.0
import { typed } from '../cli/text.ts'
import { KINDS } from '../content/kinds.ts'
import type { Words } from './index.ts'
import { findingInTurkish } from './tr-findings.ts'
import { whyOf } from './why.ts'

const SITE = 'Bu klasörün sitesi yerine kullanılacak site; adı ya da kimliği'
const WEBSITE = 'Web sitesi; adı ya da kimliği'
const YES = 'Sormadan devam eder'
const SITES = 'Yalnız bu siteler; adları ya da kimlikleri, aralarında virgülle'
const ALL_SITES = 'Bu bilgisayarın erişebildiği bütün siteler'
const SLUG = "Eklentinin Cliux'taki kimliği; buradaki manifest.json dosyasındakinin yerine geçer"
const AGENCY = 'Eklentiyi yapan ajans; adı ya da kimliği'
const DRY = 'Yalnız ne yapılacağını söyler; hiçbir şey değişmez'
const WAITING = { wait: 'Onaylanıp yayına çıkana kadar bekler', timeout: 'En çok kaç dakika bekleneceği', open: 'Onay sayfasını tarayıcıda açar' }
const NOT_FOUND = {
  website: 'Bu web sitesi artık yok.',
  page: 'Böyle bir sayfa yok ya da aynı adı taşıyan birden çok sayfa var.',
  item: 'O sayfanın koleksiyonunda böyle bir öğe yok.',
  version: 'Böyle bir sürüm yok.',
  approval: 'Bu bilgisayar bu adla bir şey istemedi.',
  form: 'Burada böyle bir form yok ya da aynı adı taşıyan birden çok form var.',
  change: 'Komut satırı burada son 30 günde böyle bir değişiklik yapmadı.',
  plugin: 'Ajansın bu kimlikte bir eklentisi yok.',
  page_file: 'Web sitesinin hiçbir sayfasına ait olmayan bir dosya var. Her sayfanın dosyasını `cliux code pull` listeler.',
}
const NO_ACCESS = 'oraya yazma izniniz yok. İzni değiştirin ya da başka bir klasör kullanın'
const NOT_WRITTEN = { EACCES: NO_ACCESS, EPERM: NO_ACCESS, EROFS: 'o diske hiçbir şey yazılamıyor. Başka bir klasör kullanın', ENOSPC: 'disk dolu. Yer açıp komutu yeniden çalıştırın', ENOTDIR: 'klasörlerinden birinin adını bir dosya taşıyor. Onu başka yere alın', EISDIR: 'bu adda bir klasör var. Onu başka yere alın', link: 'oradaki bir bağlantı başka yere gidiyor. Yerine gerçek bir klasör koyun', moved: 'az önce değiştirildi' }
const NO_NAME = 'adresi bulunamadı'
const BETWEEN = 'bu ağda araya giren bir şey var. Onun sertifikasını bir dosyaya koyun ve dosyanın adını NODE_EXTRA_CA_CERTS değerine yazın'
const NOT_REACHED = { ENOTFOUND: NO_NAME, EAI_AGAIN: NO_NAME, ENETUNREACH: 'ağ bağlantısı yok', EHOSTUNREACH: 'ağ bağlantısı yok', ETIMEDOUT: 'çok uzun sürdü', UND_ERR_CONNECT_TIMEOUT: 'çok uzun sürdü', ECONNREFUSED: 'bağlantı geri çevrildi', ECONNRESET: 'bağlantı koptu', UND_ERR_SOCKET: 'bağlantı koptu', SELF_SIGNED_CERT_IN_CHAIN: BETWEEN, DEPTH_ZERO_SELF_SIGNED_CERT: BETWEEN, UNABLE_TO_GET_ISSUER_CERT_LOCALLY: BETWEEN, UNABLE_TO_VERIFY_LEAF_SIGNATURE: BETWEEN }
const HISTORY = {
  no_git: () => 'bu klasör bir Git deposunda değil ya da depoda henüz commit yok.',
  uncommitted: () => "Cliux'taki kod, o hâliyle hiç commit edilmemiş bir değişiklikten gönderilmiş.",
  shallow: () => 'deponun buradaki kopyasında geçmişin yalnız bir kısmı var.',
  unknown: (commit: string) => `${commit} commit'i bu depoda yok.`,
}

const ABOUT = {
  publish: `Web sitesinde kim kaydetmiş olursa olsun, kaydedilen her şey yayına çıkar; listesini --dry-run gösterir. Komut, onay sayfasının adresini alınca biter; --wait ile ziyaretçiler sonucu görene kadar bekler.`,
  pluginsTest: `Site, eklentiyi yapan ajansın kendi sitelerinden biri olur. Bu bilgisayar bir siteyi ilk kez değiştirirken doğru site mi diye sorar; cevap verecek kimsenin olmadığı yerde bunu önceden söyleyin: cliux link --site <site>`,
  codePush: `Dosyalar "cliux code pull" komutunun koyduğu yerde durur:

  code/masterPage.js        her sayfada çalışır
  code/pages/<sayfa>.js     yalnız o sayfada çalışır
  code/public/<ad>.js       birkaçının ortak kullandığı kod: burada export,
                            orada import { price } from 'public/<ad>'

code/public/ içindeki yeni bir dosya yeni bir modüldür. Sayfa ise editörde açılır, dosyası ondan sonra gelir.`,
  contentPush: `Yeni olan yeni bir dosyadır ve kimliği yoktur. Bir yazı content/posts/<adres>.md dosyasıdır:

  ---
  title: Çavdar ekmeği
  ---

  Markdown ile yazılmış metni.

Yeni bir öğe, content/collections/<ad>/items.json içine eklenen bir { "values": { … } } satırıdır; neleri tutabileceğini yanındaki fields.json söyler. Bir ürün content/products/<ad>.json dosyasıdır ve oradaki ötekiler gibi yazılır. Bir yazıdaki [[keep …]] satırı, düz metnin tutamadığı bir şeyin yeridir; olduğu yerde bırakın.`,
}

/** A website that is called what its site is called is named once. */
const placed = (website: string, site: string) => (website === site ? `"${site}"` : `"${website}" (${site})`)
export const tr: Words = {
  failed: 'Yapılmadı.',
  stopped: 'Durdu.',
  next: 'Sıradaki:',

  yes: 'Evet',
  no: 'Hayır',

  spent: (seconds) => (seconds >= 60 ? `${Math.floor(seconds / 60)} dk ${Math.floor(seconds % 60)} sn` : Number.isInteger(seconds) ? `${seconds} sn` : `${Math.max(0.1, seconds).toFixed(1).replace('.', ',')} sn`),

  asked: {
    agree: (yes, no) => `Evet için ${yes}, hayır için ${no}. Enter işaretli olanı seçer.`,
    choose: 'Oklarla gezin, Enter ile seçin. Esc durdurur.',
    find: 'Aramak için yazın. Oklarla gezin, Enter ile seçin. Esc durdurur.',
    write: 'Enter ile devam edin. Esc durdurur.',
    search: 'Ara:',
    nothing: 'Bu adda bir şey yok.',
    more: (count) => `ve ${count} tane daha`,
    left: 'durduruldu',
  },

  doing: {
    asking: "Cliux'a soruluyor",
    sending: "Cliux'a iletiliyor",
    again: (tried, tries) => `Bağlantı koptu. Yeniden deneniyor (${tried}/${tries})`,
    later: (seconds) => `Cliux meşgul. ${seconds} saniye sonra yeniden denenecek`,
    each: (at, all, name) => `${at}/${all}: ${name}`,
    reading: 'Web sitesi okunuyor',
    sendingCode: 'Kod gönderiliyor',
    sendingContent: 'İçerik gönderiliyor',
    rehearsing: "Cliux'ta deneniyor, hiçbir şey değişmiyor",
    uploading: 'Yükleniyor',
  },
  did: {
    compared: "Cliux'taki ile karşılaştırıldı",
    rehearsed: "Cliux'ta denendi, hepsi kabul ediliyor",
  },

  help: {
    about: 'Terminalden Cliux: siteleriniz, kodları ve içerikleri, bir de eklentiler.',
    usage: 'Kullanım:',
    command: 'komut',
    flags: 'seçenekler',
    flagsTitle: 'Seçenekler',
    commands: 'Komutlar',
    everywhere: 'Her komutla',
    examples: 'Örnekler',
    unless: 'yazılmazsa:',
    value: 'değer',
    places: { change: 'değişiklik', deliveries: 'gönderimler', files: 'dosyalar', folder: 'klasör', form: 'form', name: 'ad', page: 'sayfa', search: 'arama', shell: 'kabuk', source: 'kaynak', url: 'adres', version: 'sürüm', what: 'hangisi' },
    more: `Biri hakkında daha fazlası: ${typed('cliux <komut> --help')}`,
    list: `Hepsi, birer cümleyle: ${typed('cliux commands')}`,
    groups: { start: 'Başlangıç', code: 'Kod', content: 'İçerik', live: 'Yayın', plugins: 'Eklenti', records: 'Kayıtlar', tools: 'Araçlar' },
    approval: {
      1: "Okur ya da yalnız bu bilgisayarı veya Cliux'taki bir taslağı değiştirir. Hiçbir şey sormaz.",
      2: 'Neyi değiştireceğini gösterir ve sorar; --yes cevap yerine geçer. Bu bilgisayardan bir site ilk kez değiştirilirken site ayrıca sorulur; bunu --yes değil, sitenin `cliux link` ya da --sites ile yazılan adı cevaplar.',
      3: 'Yayın beklemeden hemen geçerli olur: bunun istendiğini, --yes yanında, --allow-live söyler.',
      4: "Ziyaretçilerin göreceği, bir kişi Cliux'taki bir sayfada onaylayana kadar bekler. Hiçbir seçenek bunun yerine geçmez. Taslaklar 2'deki gibi yalnız sorulur, yayın beklemeyenler 3'teki gibi gönderilir.",
    },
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
      input: { site: SITE, website: WEBSITE, sites: SITES, allSites: 'Bu bilgisayarın erişebildiği bütün web siteleri, her biri bir satırda' },
    },
    open: { summary: 'Web sitesini, panelini ya da editörünü tarayıcıda açar', input: { what: 'Açılacak yer: console (panel), editor (editör) ya da site', site: SITE, website: WEBSITE } },
    preview: {
      summary: 'Kaydedilmiş hâli, elinde bağlantı olan herkese gösteren bir bağlantı oluşturur',
      input: { page: 'Açılacağı sayfa; adresi ya da adı. Belirtilmezse ana sayfa', days: 'Kaç gün çalışacağı', dryRun: DRY, yes: YES, site: SITE, website: WEBSITE },
    },
    publish: {
      summary: "Kaydedilenlerin yayına çıkmasını ister; onayı Cliux'ta siz verirsiniz",
      about: ABOUT.publish,
      input: { ...WAITING, dryRun: 'Yalnız yayına çıkacakları listeler', site: SITE, website: WEBSITE },
    },
    'versions list': { summary: 'Web sitesinin son yayınlarını listeler', input: { site: SITE, website: WEBSITE } },
    rollback: {
      summary: "Eski bir sürümün yeniden yayına çıkmasını ister; onayı Cliux'ta siz verirsiniz",
      input: { version: 'Sürümün numarası; görmek için: cliux versions list', ...WAITING, dryRun: DRY, site: SITE, website: WEBSITE },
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
      input: { folder: 'Eklentinin klasörü', out: 'Yazılacak zip; yazılmazsa eklenti klasörünün yanında <kimlik>-<sürüm>.zip', slug: "Eklentinin Cliux'taki kimliği", after: 'Yüklediğiniz son sürüm' },
    },
    'plugins create': {
      summary: "Bu klasördeki eklentiyi Cliux'ta ajansınızın eklentisi olarak oluşturur",
      input: { folder: 'Eklentinin klasörü', slug: "Cliux'taki kimliği; yazılmazsa manifest.json dosyasındaki", name: 'Eklentinin adı; yazılmazsa manifest.json dosyasındaki', agency: AGENCY, dryRun: DRY },
    },
    'plugins upload': {
      summary: 'Eklentiyi denetler ve yeni bir sürüm olarak yükler',
      input: { source: "Eklentinin klasörü ya da zip'i", dryRun: DRY, slug: SLUG, agency: AGENCY },
    },
    'plugins test': {
      summary: 'Bir sürümü, yalnız giriş yapanların görmesi için ajansınızın bir sitesine koyar',
      about: ABOUT.pluginsTest,
      input: { version: 'Sürüm numarası; yazılmazsa en yenisi', site: 'Site; adı ya da kimliği', remove: 'Denemeyi siteden kaldırır', dryRun: DRY, yes: YES, slug: SLUG, agency: AGENCY },
    },
    'plugins submit': {
      summary: 'Bir sürümü Cliux inceleme ekibine gönderir',
      input: { version: 'Sürüm numarası; yazılmazsa en yeni taslak', dryRun: DRY, yes: YES, slug: SLUG, agency: AGENCY },
    },
    'plugins withdraw': {
      summary: 'Bir sürümü inceleme ekibinden geri alır',
      input: { version: 'Sürüm numarası; yazılmazsa incelemede olan', dryRun: DRY, yes: YES, slug: SLUG, agency: AGENCY },
    },
    'plugins publish': {
      summary: "Onaylanmış bir sürümün yayına çıkmasını ister; son sözü Cliux'ta siz söylersiniz",
      input: { version: 'Sürüm numarası; yazılmazsa onaylanmış en yeni sürüm', ...WAITING, dryRun: DRY, slug: SLUG, agency: AGENCY },
    },
    'plugins status': { summary: 'Her sürümün durumunu ve inceleme ekibinin yazdıklarını gösterir', input: { slug: SLUG, agency: AGENCY } },
    'plugins list': { summary: 'Ajansınızın yaptığı eklentileri listeler', input: { agency: 'Yalnız bu ajans; adı ya da kimliği' } },
    'code pull': {
      summary: 'Web sitesinin kodunu bu klasöre getirir',
      input: { overwrite: "Dosya burada da değişmiş olsa bile Cliux'takini alır" },
    },
    'code diff': {
      summary: "Buradaki kodun Cliux'takinden farkını gösterir",
      input: { files: 'Yalnız bu dosyalar ya da klasörler' },
    },
    'code push': {
      summary: "Burada değişen kodu Cliux'a gönderir; ya hepsi gider ya hiçbiri",
      about: ABOUT.codePush,
      input: {
        files: 'Yalnız bu dosyalar ya da klasörler',
        sites: 'Bu modülleri yalnız adı yazılan sitelere gönderir; adları ya da kimlikleri, aralarında virgülle. Bu klasörün sitesi de ancak adı yazılırsa alır',
        deleteModule: "Dosyası burada silinmiş bir modülü Cliux'tan da siler",
        replaceOnline: "Cliux'ta değişmiş olanın üstüne yazar; `code diff` çıktısının sonundaki kelimeyi ister",
        unchecked: 'Düzeltilecek bir şey olsa da gönderir',
        dryRun: 'Yalnız gönderilecekleri listeler',
        yes: YES,
      },
    },
    'content pull': {
      summary: 'Sitenin içeriğini bu klasöre getirir: yazılar, öğeler, ürünler, çeviriler, taşınan adresler, menü, arama metinleri',
      input: { what: `Yalnız bunlar: ${KINDS.join(', ')}`, overwrite: "Kayıt burada da değişmiş olsa bile Cliux'takini alır" },
    },
    'content diff': {
      summary: "Buradaki içeriğin Cliux'takinden farkını gösterir",
      input: { what: 'Yalnız bu türler, dosyalar ya da klasörler' },
    },
    'content push': {
      summary: "Burada değişen içeriği Cliux'a gönderir ve her birinin ne zaman geçerli olacağını söyler",
      about: ABOUT.contentPush,
      input: {
        what: 'Yalnız bu türler, dosyalar ya da klasörler',
        replaceOnline: "Cliux'ta değişmiş olanın üstüne yazar; `content diff` çıktısının sonundaki kelimeyi ister",
        allowLive: 'Yayın beklemeden hemen geçerli olacakları da gönderir: ürünler, taşınan adresler, mağaza çevirileri',
        dryRun: "Cliux'ta dener ve gönderilecekleri listeler; hiçbir şey değişmez",
        yes: YES,
        ...WAITING,
      },
    },
    'seo review': {
      summary: 'Kayıtlı sayfalarda arama motorunun bulamayacağı şeyleri gösterir: başlık, açıklama, görsel metni',
      input: { site: SITE, website: WEBSITE, sites: SITES, allSites: ALL_SITES },
    },
    export: {
      summary: 'Sayfaları, kodu ve içeriği saklamanız için bir klasöre yazar; geri yüklenemez',
      input: { folder: 'Yeni bir klasör; yazılmazsa adını siteden ve günden alır', site: SITE, website: WEBSITE },
    },
    'changes list': {
      summary: 'Komut satırının son 30 günde bir sitede neleri değiştirdiğini listeler',
      input: { limit: 'Kaç tane; en yenisinden başlar', site: SITE },
    },
    'changes undo': {
      summary: 'O değişikliklerden birini önceki hâline döndürür',
      input: { change: 'Kimliği; bakmak için: cliux changes list', allowLive: 'Yayın beklemeden hemen geçerli olacak olsa da geri alır', dryRun: "Cliux'ta dener ve neyin geri döneceğini söyler; hiçbir şey değişmez", yes: YES, site: SITE },
    },
    'deliveries list': {
      summary: 'Bir sitenin formlarının başka programlara neler gönderdiğini ve nelerin ulaşmadığını listeler',
      input: { form: 'Yalnız bu form; adı ya da kimliği', state: 'Yalnız bunlar: waiting (bekleyen), sent (giden), failed (gitmeyen)', limit: 'Her siteden kaç tane; en yenisinden başlar', site: SITE, sites: SITES, allSites: ALL_SITES },
    },
    'deliveries resend': {
      summary: 'Ulaşmayanları yeniden gönderir',
      input: { deliveries: 'Kimlikleri; bakmak için: cliux deliveries list', allFailed: 'Gitmeyenlerin hepsi', form: '--all-failed ile: yalnız bu formunkiler', site: SITE, dryRun: 'Yalnız nelerin gönderileceğini listeler', yes: YES },
    },
    'agents setup': { summary: "Bu bilgisayardaki bir yapay zekâ uygulamasının Cliux'a nasıl bağlanacağını gösterir", input: {} },
    'code check': {
      summary: 'Sayfa kodunu siteye ulaşmadan denetler',
      input: { folder: 'Sitenin kod klasörü' },
    },
    dev: {
      summary: 'Web sitesini bu bilgisayarda, bu klasördeki kodla açar',
      input: { port: 'Web sitesinin portu; yazılmazsa 4600 ve sonrasındaki ilk boş port', open: 'Web sitesini tarayıcınızda açar' },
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
    commands: { summary: 'Bütün komutları listeler ya da birinin her şeyini anlatır', input: { name: 'Bir komut ya da birkaçının ortak ilk kelimesi', full: '--json ile: her komutun her şeyi' } },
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

  newer: (version, how) => `Cliux ${version} çıktı. Almak için: ${how}`,

  refusals: {
    usage: ({ what }) => String(what),
    cancelled: ({ waits }) => (waits ? `Beklemeyi durdurdunuz. İstenen iş sürüyor. Durumunu görmek için: ${waits}` : 'Durdurdunuz. Hiçbir şey değişmedi.'),
    unexpected: ({ report }) => `Programın kendisinde bir hata oldu. Raporu şurada: ${report}. Kimseye gönderilmedi; bize yazarsanız ekleyebilirsiniz.`,
    check_failed: ({ count }) => `Düzeltilecek ${count} şey var.`,
    check_unavailable: ({ why }) => `Denetlenemedi: ${why}`,
    folder_not_empty: ({ folder }) => `${folder} klasörü boş değil. Başka bir klasör adı verin.`,
    folder_missing: ({ folder }) => `${folder} diye bir klasör yok.`,
    cannot_write: ({ file, why }) => `${file} yazılamadı: ${whyOf(NOT_WRITTEN, why)}.`,
    manifest_invalid: ({ why }) => `manifest.json henüz kullanılamıyor: ${why}`,
    port_in_use: ({ port }) => `${port} portunu başka bir program kullanıyor. Onu kapatın ya da --port ile başka bir port yazın.`,
    not_local: ({ url }) => `${url} bu bilgisayarda değil. Deneme gönderimi yalnız localhost adresine gider.`,
    no_answer: ({ url, why }) => `${url} cevap vermedi: ${whyOf(NOT_REACHED, why)}. Önce programınızı başlatın.`,
    receiver_refused: ({ status }) => `Programınız ${status} cevabını verdi. Cliux yalnız 200 ile 299 arasını teslim edilmiş sayar.`,
    signature_mismatch: ({ why }) => String(why),
    not_healthy: ({ names }) => `Düzeltilecekler: ${names}.`,
    not_linked: () => 'Bu klasör henüz bir web sitesine bağlı değil. Bağlayın ya da --site ile adını yazın.',
    linked_elsewhere: ({ file }) => `Bu klasörde başka bir web sitesinin kodu var; bunu ${file} söylüyor. Başka bir klasör kullanın ya da önce o dosyayı silin.`,
    project_invalid: ({ file, why }) => `${file} kullanılamıyor: ${why}. Eski hâline getirin ya da silip yeniden başlayın.`,
    local_changes: ({ count, what }) => `${count} ${what === 'entry' ? 'kayıt' : 'dosya'} hem burada hem Cliux'ta değişmiş. Hiçbir şey yazılmadı. Farka bakın; sonra --overwrite ile Cliux'takini alın ya da kendinizinkini gönderin.`,
    unsafe_name: ({ name }) => `Cliux'taki bir modülün adı "${name}" ve bu bilgisayar o adda bir dosyayı ötekilerin yanında tutamaz. Kod panelinde adını değiştirin. Hiçbir şey yazılmadı.`,
    changed_online: ({ count, what }) => `${what === 'entry' ? `${count} kayıt ` : count ? `${count} dosya ` : ''}Cliux'ta değişmiş ve bu değişiklik burada henüz yok. Hiçbir şey gönderilmedi.`,
    older_commit: ({ commit }) => `Cliux'taki kod, sizde olmayan bir commit'ten gönderilmiş${commit ? ` (${commit})` : ''}; sizinki daha eski olabilir. Hiçbir şey gönderilmedi.`,
    history_needed: ({ how, commit }) => `Sizinkinin Cliux'takinden yeni olup olmadığı anlaşılamıyor: ${HISTORY[how as keyof typeof HISTORY](String(commit))} Hiçbir şey gönderilmedi.`,
    live_change: ({ count }) => `Bunlardan ${count} tanesi yayın beklemeden hemen geçerli olur. Hiçbir şey değişmedi. İstediğiniz buysa --allow-live ekleyin.`,
    partly_sent: ({ why, done, left }) => `Yarıda kaldı: ${why} Biten: ${done}. Kalan: ${left}. Kalanı göndermek için komutu yeniden çalıştırın.`,
    module_in_use: ({ module, files }) => `${module} dosyasını hâlâ içe aktaranlar var: ${files}. Önce oralardaki import satırını kaldırın. Hiçbir şey gönderilmedi.`,
    too_large: ({ what, file, kb, most }) => (what === 'file' ? `${file}: ${kb} KB. Bir dosya en çok ${most} KB olabilir. Hiçbir şey gönderilmedi.` : `Tek seferde en çok ${most} KB gönderilebilir. Dosyaların bir kısmının adını yazın, kalanını ardından gönderin.`),
    unsupported_page: () => 'Bu web sitesinin sayfaları, komut satırının henüz çalışamadığı bir biçimde yapılmış. Onları editörde değiştirin.',
    stopped_at: ({ website, why, done, left }) => `Şurada durdu: "${website}". ${why} Ondan önce biten: ${done}. Kalan: ${left}.`,
    site_unconfirmed: ({ site }) => `Bu bilgisayardan "${site}" sitesinde daha önce hiçbir şey değiştirilmedi. Hangi sitenin kastedildiği kesin olsun diye önce klasörünü bağlayın.`,
    not_signed_in: () => 'Burada giriş yapmadınız ya da bu giriş sona erdi.',
    login_cancelled: () => 'Tarayıcıda onay verilmedi, giriş yapılmadı.',
    code_expired: () => 'Tarayıcıdan gelen onay eskimiş ya da daha önce kullanılmış. Yeniden giriş yapın.',
    access_denied: ({ message }) => String(message ?? 'Hesabınızın orada bunu yapma yetkisi yok. Yerin sahibi izin verebilir.'),
    read_only: () => 'Bu bilgisayara yalnız bakma izni verdiniz. Yeniden giriş yapıp değiştirmeye izin verin.',
    place_closed: () => 'Komut satırı orada kapalı. Yerin sahibi, ayarlarındaki komut satırı sayfasından açabilir.',
    place_not_allowed: () => 'Bu girişin oraya erişimi yok. Yeniden giriş yapıp orayı seçin ya da başka hesap kullanın.',
    not_found: ({ what }) => NOT_FOUND[what as keyof typeof NOT_FOUND] ?? 'Adını yazdığınız şey burada yok.',
    not_published: ({ website }) => `${website} henüz yayında değil, açılacak bir şey yok.`,
    nothing_changed: () => 'Kaydedilen her şey zaten yayında. Yayınlanacak bir şey yok.',
    draft_changed: () => 'Siz bakarken bir şey kaydedildi. Görmek için komutu yeniden çalıştırın.',
    terms_needed: ({ url }) => `Önce ajansın sahibinin geliştirici sözleşmesini kabul etmesi gerekiyor: ${url}`,
    slug_taken: () => 'Bu kimlik başka bir eklentide kullanılıyor. Başka bir tane seçin ve manifest.json dosyasına da yazın.',
    upload_refused: ({ message }) => String(message),
    not_your_site: () => 'Bir sürüm yalnız eklentiyi yapan ajansın kendi sitesinde denenebilir.',
    listing_incomplete: ({ url, missing }) => `Eklentinin pazarda görünecek bilgileri eksik:\n  ${missing}\nBuradan tamamlanır: ${url}`,
    not_approved_yet: () => 'Yalnız Cliux inceleme ekibinin onayladığı bir sürüm yayına çıkabilir.',
    plan_required: () => "Bu sitenin planında yayında olmak yok. Başka bir plan Cliux'ta seçilir.",
    version_gone: () => 'O eski sürüm artık saklanmıyor.',
    changed_since: () => 'Bunu o günden sonra biri değiştirdi; onun bıraktığı gibi kalıyor.',
    already_undone: () => 'Bu değişiklik daha önce geri alınmış.',
    cannot: ({ message }) => String(message ?? 'Şu anki durumda orada bu yapılamaz.'),
    declined: () => "Cliux'ta hayır dediniz, hiçbir şey yapılmadı.",
    not_approved: ({ why }) => `Bu artık onayınızı beklemiyor, hiçbir şey yapılmadı.${why ? ` ${why}` : ''} Hâlâ istiyorsanız komutu yeniden çalıştırın.`,
    publish_failed: ({ why }) => `Yayına çıkmadı. ${why || 'Ziyaretçiler web sitesini eski hâliyle görüyor.'}`,
    wait_timeout: ({ minutes }) => `${minutes} dakika içinde karar verilmedi. Cliux'ta sizi beklemeye devam ediyor.`,
    cli_closed: () => 'Komut satırı şu anda kapalı. Daha sonra yeniden deneyin.',
    upgrade_required: ({ minimum }) => `Bu sürüm artık Cliux için eski. En az gereken sürüm: ${minimum}`,
    rate_limited: ({ seconds }) => `Çok fazla istek.${seconds ? ` ${seconds} saniye sonra yeniden deneyin.` : ' Bir dakika sonra yeniden deneyin.'}`,
    busy: () => 'Orada başka bir komutunuz hâlâ çalışıyor. Biraz sonra yeniden deneyin.',
    offline: ({ why }) => `Cliux'a ulaşılamadı: ${whyOf(NOT_REACHED, why)}. Bağlantınıza bakıp yeniden deneyin.`,
    server_away: ({ status }) => `Cliux beklendiği gibi cevap vermedi${status ? ` (${status})` : ''}. Birkaç dakika sonra yeniden deneyin.`,
    outcome_unknown: () => 'Cevap gelmeden bağlantı koptu; iş yapılmış olabilir. Yeniden yapmadan önce bakın.',
    refused: ({ message }) => String(message),
  },

  login: {
    signingIn: 'Giriş yapılıyor',
    open: 'Tarayıcınızda bu sayfa açılıyor. Bu bilgisayarın nerelere erişebileceğini orada seçin:',
    waits: 'Onayınız bekleniyor. Ctrl+C durdurur.',
    done: (email: string, device: string) => `Giriş yapıldı: ${email}. Bu bilgisayarın Cliux'taki adı: "${device}".`,
    inFile: 'Bu sistemde anahtarlar için ayrı bir yer yok; anahtarınız yalnız sizin okuyabildiğiniz bir dosyada duruyor.',
  },

  logout: {
    signingOut: 'Çıkış yapılıyor',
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
    none: `Bu bilgisayarda hesap yok. Giriş yapmak için: ${typed('cliux login')}`,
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
    done: (website, site, file) => `Bu klasör artık şu web sitesi için: ${placed(website, site)}. ${file} dosyasına yazıldı; dosyalarınızla birlikte saklayın.`,
    readOnly: 'Bu bilgisayar ona yalnız bakabilir.',
    above: 'Bu dosya daha üstteki bir klasörde duruyor; onun altındaki her klasör aynı web sitesi içindir.',
  },

  changes: {
    all: (pages) => `tamamı, ${pages} sayfa`,
    page: { new: 'yeni', changed: 'değişti', removed: 'siteden kalkıyor' },
    beside: 'Ayrıca',
    rest: 'kaydedilen diğer her şey: üst bölüm, alt bölüm, menü, renkler ve kod',
    parts: { details: 'ad, açıklama ya da simge', look: 'renkler', header: 'üst bölüm', footer: 'alt bölüm', menu: 'menü', phone: 'telefon çubuğu', social: 'sosyal medya bağlantıları', code: 'kod' },
  },

  home: {
    sites: (count) => `${count} site`,
    loading: 'Siteleriniz getiriliyor',
    welcome: 'Henüz giriş yapmadınız.',
    none: 'Bu bilgisayara hiç site verilmemiş. Yeniden giriş yapıp erişebileceği siteleri seçin.',
    small: (columns, rows) => `Bu pencere çok küçük. En az ${columns} sütun ve ${rows} satır gerekir.`,
    never: 'hiç',
    today: (time) => `bugün ${time}`,
    yesterday: (time) => `dün ${time}`,
    allLive: 'Kaydedilen her şey yayında.',
    linked: 'Bu klasör bu web sitesi için.',
    unsent: 'Bu klasörde gönderilmemiş',
    codeFirst: 'Bu klasördeki kod henüz gönderilmedi. Önce: s',
    contentFirst: 'İçerik henüz gönderilmedi: cliux content push',
    onlyLook: 'Bu siteye buradan yalnız bakabilirsiniz.',
    notLinked: 'Bu klasör bu web sitesi için değil. Kodunun klasöründe: cliux link',
    neverLive: 'Henüz yayında değil, açılacak bir şey yok.',
    again: 'r yeniden sorar.',
    back: 'Enter sitelerinize döner. q çıkar.',
    arrows: 'yukarı, aşağı',
    jobs: { publish: 'Yayınla', site: 'Web sitesini aç', console: 'Panelini aç', editor: 'Editörünü aç', preview: 'Önizleme bağlantısı oluştur', diff: 'Kodunu karşılaştır', push: 'Kodunu gönder' },
    short: { publish: 'yayınla', push: 'kodu gönder', site: 'aç' },
    keys: { move: 'Başka bir site', choose: 'seç', search: 'ara', jobs: 'işler', again: 'Yeniden sor', help: 'tuşlar', quit: 'çık', back: 'geri', go: 'başlat', take: 'tamam' },
    ways: { login: 'Giriş yap', choose: 'Yeniden giriş yapıp siteleri seç', plugin: 'Hesapsız bir eklenti dene', commands: 'Bütün komutları gör', again: 'Yeniden dene', doctor: 'Bu bilgisayara bak' },
  },

  status: {
    published: 'Son yayın',
    notLive: 'Yayında olmayan',
    code: 'Kod',
    domains: 'Alan adları',
    waiting: 'Sizi bekleyen',
    nothing: 'yok, hepsi yayında',
    here: 'Bu klasörde',
    unsent: (file, more) => `gönderilmemiş: ${file}${more ? ` ve ${more} dosya daha` : ''}`,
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
    title: (website, site) => `Yayına çıkacaklar: ${placed(website, site)}`,
    approve: "Cliux'ta okuyup onaylayın. Onaydan önce hiçbir şey yayına çıkmaz.",
    waits: 'Kararınız bekleniyor. Ctrl+C beklemeyi durdurur, isteği değil.',
    openUntil: (until) => `Şu ana kadar açık: ${until}`,
    unchanged: (website) => `"${website}" üzerinde kaydedilen her şey zaten yayında.`,
    unsent: "Bu klasörde değişti, ama Cliux'a gönderilmedi:",
    running: 'Yola çıktı. Ziyaretçiler görene kadar bekleniyor.',
    started: (version) => `Sürüm ${version} yola çıktı.`,
    live: (version, address) => `${version === null ? 'Yayında' : `Sürüm ${version} yayında`}.${address ? ` ${address}` : ''}`,
  },

  would: {
    nothing: 'Hiçbir şey yapılmadı.',
    rollback: (version) => `Sürüm ${version} için yeniden yayın onayı istenecek.`,
    preview: (website) => `Kaydedilmiş hâli gösteren bir bağlantı oluşturulacak: "${website}"`,
    create: (name, slug, agency) => `Oluşturulacak eklenti: ${name} (${slug}). Ajans: ${agency}`,
    upload: (slug, version, agency) => `Yüklenecek sürüm: ${slug} ${version}. Ajans: ${agency}`,
    tryOut: (slug, version, site) => `${slug} ${version} denenmek üzere "${site}" sitesine konacak.`,
    takeOff: (slug, site) => `${slug} denemesi, orada sakladığı verilerle birlikte "${site}" sitesinden kaldırılacak.`,
    submit: (slug, version) => `${slug} ${version} incelemeye gönderilecek.`,
    withdraw: (slug, version) => `${slug} ${version} inceleme ekibinden geri alınacak.`,
    publishPlugin: (slug, version) => `${slug} ${version} sürümünün markete çıkması için onayınız istenecek.`,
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
    notes: 'Yükleme bunlara bakmaz, ziyaretçi fark eder',
    leftOut: (names) => `Zip'e girmeyenler: ${names}`,
    taken: (name, version, files, kib) => `Düzeltilecek bir şey yok. ${name} ${version} yüklenebilir: ${files} dosya, ${kib} KiB.`,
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

  local: {
    ready: (website, site) => `Bu klasördeki kodla ${placed(website, site)} şu adreste:`,
    stop: "Burada kaydettiğiniz her değişikliği izler, Cliux'a hiçbir şey kaydetmez. Ctrl+C ile durur.",
    still: "Tasarım, Cliux'ta kayıtlı olandır. Mağaza, randevu ve form gibi uygulamalar ile telefon menüsü bu görünümde çalışmaz.",
    changed: (errors) => (errors ? `Değişti. Düzeltilecek ${errors} şey var:` : 'Değişti.'),
    kept: (what) => `${what} bu bilgisayardan öteye gitmedi: bu görünümden web sitesine hiçbir şey ulaşmaz.`,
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
    notes: 'Ziyaretçinin fark edeceği',
    data: 'Saklanan veri',
    noData: 'Henüz yok',
    clearData: 'Hepsini sil',
    log: 'Çağrılar',
    unanswered: 'cevap yok',
    offered: 'Eklenti bir bağlantı öneriyor:',
    notStarted: 'Eklenti başlamadı. Sayfasının /api/plugin-sdk/v1.js dosyasını yüklemesi gerekir. Başka bir uygulamanın içindeki tarayıcı onu boş bırakabilir; o zaman bu adresi kendi tarayıcınızda açın.',
    close: 'Kapat',
    siteName: 'Örnek site',
  },

  plugins: {
    noAgency: 'Bu girişin bir ajansın eklentilerine erişimi yok. Yeniden giriş yapıp eklentileri seçin.',
    whichAgency: 'Eklentiyi hangi ajans yapıyor?',
    noManifest: 'Burada manifest.json yok. Eklentinin klasörüne gidin ya da eklentiyi --slug ile belirtin.',
    noSlug: 'slug alanı yok',
    notAZip: 'Bu, içinde manifest.json olan bir zip değil.',
    zipTooLarge: (most) => `Zip ${most} MB sınırını aşıyor.`,
    states: {
      plugin: { draft: 'taslak', published: 'listede', unlisted: 'listede değil', suspended: 'Cliux askıya aldı', archived: 'arşivlendi' },
      version: { draft: 'taslak', in_review: 'incelemede', changes_requested: 'değişiklik istendi', rejected: 'reddedildi', approved: 'onaylandı', published: 'yayında', superseded: 'yenisiyle değişti', withdrawn: 'Cliux geri çekti' },
    },
    none: 'Henüz eklenti yok.',
    liveIs: (version) => `${version} yayında`,
    termsWait: (url) => `Ajansın sahibi geliştirici sözleşmesini henüz kabul etmedi: ${url}`,
    created: (name, slug, agency) => `${name} (${slug}) eklentisi oluşturuldu. Ajans: ${agency}`,
    listingThere: `Tanıtım metni, görseller ve fiyat orada doldurulur. Kodu göndermek için: ${typed('cliux plugins upload')}`,
    uploaded: (slug, version, agency) => `${slug} ${version} taslak olarak yüklendi. Ajans: ${agency}`,
    thenSubmit: `Bir sitede denemek için: ${typed('cliux plugins test')}. İncelemeye göndermek için: ${typed('cliux plugins submit')}`,
    notes: 'Bilmenizde yarar var',
    noVersions: `Henüz sürüm yok. Göndermek için: ${typed('cliux plugins upload')}`,
    older: (count) => `ve ${count} eski sürüm`,
    triedOn: (sites) => `denendiği site: ${sites}`,
    missing: 'İncelemeye gönderilmeden önce tamamlanacaklar',
    nothingToSend: (name) => `${name} için incelemeye gönderilebilecek bir taslak yok.`,
    submitQuestion: (name, version) => `${name} ${version} incelemeye gönderilsin mi? Tanıtım bilgileri ve fiyat, şu anki hâliyle birlikte gider.`,
    submitted: (slug, version) => `${slug} ${version} inceleme ekibinde. Karar verildiğinde Cliux'ta bildirim alırsınız.`,
    noneInReview: (name) => `${name} için incelemede olan bir sürüm yok.`,
    withdrawQuestion: (name, version) => `${name} ${version} inceleme ekibinden geri alınsın mı?`,
    withdrawn: (slug, version) => `${slug} ${version} yeniden taslak oldu.`,
    live: (slug, version) => `${slug} ${version} yayında.`,
    nothingToTry: (name) => `${name} için denenebilecek bir sürüm yok.`,
    tryQuestion: (name, version, site) => `${name} ${version} denenmek üzere "${site}" sitesine konsun mu?`,
    takeOffQuestion: (name, site) => `${name} denemesi, orada sakladığı verilerle birlikte "${site}" sitesinden kaldırılsın mı?`,
    tried: (slug, version, site) => `${slug} ${version} artık "${site}" sitesinde.`,
    takenOff: (slug, site) => `${slug} artık "${site}" sitesinde denenmiyor.`,
    whoSees: 'Onu yalnız siteye giriş yapanlar, editörde ve panelde görür. Ziyaretçiler görmez.',
  },

  code: {
    errors: 'Düzeltilecekler',
    warnings: 'Göz atmaya değer',
    nothing: 'Burada kod yok.',
    clean: (files) => `${files} dosya, düzeltilecek bir şey yok.`,
    noElements: 'Öğe adları denetlenmedi: bu klasör sitenin sayfalarını bilmiyor.',
    rules: {
      syntax: ({ why }) => `çalışmaz: ${why}. Hata bu satırda ya da hemen öncesinde`,
      too_large: ({ kb, most }) => `${kb} KB, sınır ${most} KB`,
      module_name: ({ name }) => `"${name}" modül adı olamaz: en çok 60 harf, rakam, nokta, tire ve _; klasör olmaz`,
      secret: ({ whose }) => `içinde anahtar var (${whose}). Sayfanın kodunu her ziyaretçi okuyabilir; anahtarı alındığı yerde silin`,
      import_backend: ({ from }) => `${from} içe aktarılıyor. Sunucudaki kod buradan kullanılamaz`,
      import_unknown: ({ from }) => `${from} içe aktarılıyor. Sayfa yalnız public/ içinden alabilir`,
      import_unsent: ({ from }) => `${from} içe aktarılıyor; o dosya Cliux'ta henüz yok ve gönderilenler arasında da değil`,
      import_missing: ({ from }) => `${from} içe aktarılıyor ama böyle bir dosya yok`,
      unknown_call: ({ call, instead }) => `${call} diye bir şey yok${instead ? `. Belki şu kastedildi: ${instead}` : ''}`,
      unknown_kind: ({ kind, kinds }) => `$w('${kind}') hiçbir şey bulmaz. Öğe '#adı' diye yazılır, tür şunlardan biridir: ${kinds}`,
      unknown_element: ({ element }) => `kod son alındığında ${element} diye bir öğe yoktu`,
      link: () => 'başka bir dosyaya bağ. Okunmaz ve gönderilmez',
    },
  },

  content: {
    kinds: { posts: 'Yazılar', collections: 'Öğeler', products: 'Ürünler', translations: 'Çeviriler', redirects: 'Taşınan adresler', menu: 'Menü', seo: 'Arama sonuçları', theme: 'Görünüm' },
    pullTitle: (website, site) => `İçerik: ${placed(website, site)}`,
    did: { written: (count) => `${count} getirildi`, whole: 'getirildi', removed: (count) => `${count} burada silindi`, kept: (count) => `${count} yalnız burada değişmiş`, same: (count) => `${count} aynı` },
    kept: 'burada değişmiş, olduğu gibi kaldı',
    removed: "Cliux'ta artık yok, burada da silindi",
    nothing: 'Bu sitede henüz içerik yok.',
    notHere: 'komut satırının henüz çalışamadığı bir yolla yapılmış',
    onlyRead: (kind) => `${kind}: burada yalnız okunur. Cliux'ta değiştirin.`,
    noFile: (name, kinds) => `${name}, content/ içinde bir dosya değil; şunlardan biri de değil: ${kinds}.`,
    will: { now: 'Yayın beklemeden hemen geçerli olur:', approval: "Cliux'ta onayınızı bekler, sonra ziyaretçiler görür:", publish: 'Ziyaretçiler bir sonraki yayından sonra görür:', draft: "Taslak olur, Cliux'ta siz yayınlarsınız:" },
    done: { now: 'Şu anda geçerli:', approval: 'Onayınızı bekliyor:', publish: `Ziyaretçiler şundan sonra görür: ${typed('cliux publish')}`, draft: "Taslak olarak kaydedildi. Cliux'ta siz yayınlarsınız:" },
    approved: 'Onaylandı, ziyaretçiler görüyor:',
    unseen: (website) => `"${website}" henüz yayında değil; siz yayınlayana kadar ziyaretçiler bunların hiçbirini görmez.`,
    sentTitle: (website, site) => `Gönderildi: ${placed(website, site)}`,
    question: (count) => `${count} kayıt gönderilsin mi?`,
    questionLive: (count) => `Bunlardan ${count} tanesi yayın beklemeden hemen geçerli olur. Onlar da gönderilsin mi?`,
    refused: "Cliux'un kabul etmedikleri:",
    without: (kinds) => `Bu web sitesinin sayfaları başka bir yolla yapıldığı için atlandı: ${kinds}.`,
    ignored: (files) => `İçerik değil, gönderilmedi: ${files}`,
    rules: {
      no_head: () => 'Bir yazı üç çizgilik bir satırla başlar; altında başlığı ve adresi, sonra yine üç çizgi durur.',
      head_open: () => 'Üç çizgilik ikinci satır eksik.',
      head_line: () => 'Bu satır "ad: değer" biçiminde değil.',
      head_twice: ({ name }) => `"${name}" iki kez yazılmış.`,
      head_quotes: () => 'Bir tırnak eksik ya da son tırnağın ardında bir şey var.',
      head_value: () => 'Bir değer tek satırlık yazıdır. Bir işaretle başlıyorsa tırnak içine alın.',
      head_list: () => 'Liste şöyle yazılır: [bir, iki].',
      table_head: ({ names }) => `İlk satır şu olmalı: ${names}`,
      table_quotes: () => 'Burada açılan tırnak hiç kapanmıyor.',
      not_json: () => 'JSON olarak okunamıyor.',
      missing: ({ where }) => `${where} eksik.`,
      wrong_type: ({ where }) => `${where} yanlış türde.`,
      wrong_value: ({ where }) => (where ? `${where} bu hâliyle kullanılamaz.` : 'Bu hâliyle kullanılamaz.'),
      unknown_field: ({ where, name }) => `${where ? `${where}: ` : ''}"${name}" diye bir alan yok. _ ile başlayan ad not sayılır.`,
      amount: ({ where }) => `${where} noktadan sonra iki basamakla yazılır: "129.90".`,
      move_type: () => 'Tür 301, 302, 307 ya da 308 olur.',
      move_on: () => 'Son hücre true ya da false olur.',
      too_big: ({ most }) => `Bir dosya en çok ${most} MB olabilir.`,
      same_id: ({ where, other }) => `${where ? `${where}: ` : ''}kimliği ${other} ile aynı. Yeni kaydın kimliği olmaz.`,
    },
  },

  sync: {
    pullTitle: (website, site) => `Kod: ${placed(website, site)}`,
    pushTitle: (website, site) => `Gönderilecek yer: ${placed(website, site)}`,
    did: { written: 'buraya getirildi', removed: "burada da silindi, Cliux'ta artık yok", kept: 'yalnız burada değişmiş, olduğu gibi kaldı', same: '', conflict: "hem burada hem Cliux'ta değişmiş" },
    moved: (was) => `eskiden ${was} idi, Cliux'taki adı değişmiş`,
    same: (count) => `${count} dosya zaten aynı.`,
    allSame: (count) => `${count} dosya, hepsi Cliux'taki ile aynı.`,
    noCode: 'Bu web sitesinde henüz kod yok.',
    empty: (count, files, more) => `${count} dosyada henüz kod yok: ${files}${more > 0 ? ` ve ${more} dosya daha (${typed('cliux code pull --json')})` : ''}`,
    state: { here: 'burada değişmiş', new: 'yalnız burada var', online: "Cliux'ta değişmiş, burada değişmemiş", only_online: "yalnız Cliux'ta var", gone: "Cliux'ta artık yok", no_page: 'hiçbir sayfaya ait değil' },
    why: { changed: "hem burada hem Cliux'ta değişmiş", older: "Cliux'a sizde olmayan bir commit'ten gönderilmiş", no_history: 'hangisinin yeni olduğu anlaşılamıyor', gone: "Cliux'ta artık yok", no_page: 'hiçbir sayfaya ait değil' },
    changedBy: (when, by, from) => `Oradaki son değişiklik: ${when}${by ? `, ${by}` : ''}${from === 'cli' ? ', komut satırından' : from === 'panel' ? ', kod panelinden' : ''}`,
    noDifference: "Cliux'takinden farkı yok.",
    replaceWith: (word, command = 'code push') => `Yine de Cliux'takinin üstüne yazmak için: ${typed(`cliux ${command} --replace-online ${word}`)}`,
    what: { changed: 'değişti', new: 'yeni', deleted: 'silinecek' },
    question: (count, websites) => `${count} dosya gönderilsin mi? Yer: ${websites}`,
    nothingToSend: 'Gönderilecek bir şey yok.',
    sent: (count, website, site) => `Gönderildi: ${placed(website, site)}, ${count} dosya.`,
    nothingNew: (website, site) => `${placed(website, site)} hepsine zaten sahip.`,
    behind: (website, files, command = 'code pull') => `"${website}" web sitesinde buradakinden yeni olanlar var, onlara dokunulmadı: ${files}. Getirmek için: ${typed(`cliux ${command}`)}`,
    notLive: `Kaydedildi. Ziyaretçiler şundan sonra görür: ${typed('cliux publish')}`,
    notLiveThere: 'Kaydedildi. Ziyaretçiler şundan sonra görür:',
    noFile: (name) => `Kodun içinde ${name} diye bir dosya yok.`,
    onlyModules: (name) => `${name}: bu yolla yalnız modül gider, yani public/ ya da canvas/ içindeki bir .js dosyası.`,
    twice: (name) => `${name} iki kez yazılmış.`,
    stillHere: (name) => `${name} hâlâ burada. Önce dosyayı silin, yoksa bir sonraki gönderim onu geri getirir.`,
    tooMany: (most) => `Tek seferde ${most} dosya gönderilebilir. Bir kısmının adını yazın, kalanını ardından gönderin.`,
  },

  seo: {
    reviewed: (count) => `${count} sayfa`,
    whole: 'Bütün web sitesi',
    fine: 'Düzeltilecek bir şey yok.',
  },

  archive: {
    first: "Arşiv saklamak ve okumak içindir. Cliux'ta onu geri yüklemenin bir yolu yok; elinizde arşiv var diye siteyi silmeyin.",
    done: (website, site, folder) => `${placed(website, site)} şu klasörde: ${folder}`,
    pages: 'Sayfalar',
    code: 'Kod',
    undrawn: (names) => `Adı var, saklanacak tasarımı yok; ya henüz hazırlanmamış ya da başka bir biçimde yapılmış: ${names}`,
    without: (what) => `Web sitesi bunları başka bir biçimde tuttuğu için arşivde yok: ${what}`,
    readme: (website, site, day) => `# ${website}, ${site}

${day} günü Cliux'ta kayıtlı olan her şey; yayınlanmış olsun olmasın.

- \`pages/\`: her sayfanın nasıl yapıldığı, editörün tuttuğu biçimde
- \`code/\`: web sitesinin kodu
- \`content/\`: yazılar, öğeler, ürünler, çeviriler ve ötekiler
- \`archive.json\`: burada ne olduğu, programlar için

Bu, saklamak ve okumak için bir kopyadır. Geri yüklenemez; görseller yalnız adresleriyle yer alır. Üyeler, müşteriler, siparişler ve form cevapları içinde yoktur.
`,
  },

  undo: {
    none: 'Komut satırı son 30 günde burada hiçbir şeyi değiştirmedi.',
    more: 'Daha eskileri de var. --limit ile daha çoğunu görürsünüz.',
    takenBack: 'geri alındı',
    somebody: 'başka biri yaptı',
    question: 'Geri alınsın mı?',
    questionLive: 'Yayın beklemeden hemen geçerli olur. Doğru mu?',
    first: (count) => `İlk ${count} tanesi:`,
    empty: 'boş',
    wouldGo: (count) => `${count} şey önceki hâline dönecek.`,
    back: (count) => `${count} şey önceki hâline döndü.`,
    left: (count) => `${count} şey olduğu gibi kalıyor: o günden sonra biri değiştirdi.`,
  },

  deliveries: {
    kinds: { webhook: 'webhook', slack: 'Slack', sheets: 'Google Sheets' },
    none: 'Burada bir şey yok.',
    noneIn: (count) => `Başka ${count} sitede bir şey yok.`,
    more: 'Daha eskileri de var. --limit ile daha çoğunu görürsünüz.',
    sent: 'gönderildi',
    waiting: 'gönderilmeyi bekliyor',
    trying: (tries) => `${tries} kez denendi, yeniden denenecek`,
    failed: (tries) => `${tries} denemede gönderilemedi`,
    question: (count) => (count === 1 ? 'Yeniden gönderilsin mi?' : `Bu ${count} gönderim yeniden yapılsın mı?`),
    noneFailed: 'Gitmeyen bir şey yok.',
    wouldGo: (count) => `${count} gönderim yeniden yapılacak.`,
    again: (count) => `${count} gönderim yeniden yola çıktı. Sonucunu ${typed('cliux deliveries list')} gösterir.`,
    notFailed: 'başarısız değil: ya gönderildi ya da hâlâ deneniyor',
    notHere: 'bu sitenin değil',
  },

  agents: {
    skills: 'Yapay zekâ uygulaması için beceriler',
    connector: 'Yapay zekâ uygulamasının bağlanacağı adres',
    type: 'Yazılacaklar',
    inside: (app) => `${app} içinde`,
    beside: `Terminalde çalışan bir yapay zekâ uygulaması bu programı da kullanabilir. Neler olduğunu ${typed('cliux commands --json')}, birinin her şeyini ${typed('cliux commands <komut> --json')} anlatır.`,
    alone: `Terminalde çalışan bir yapay zekâ uygulaması bu programı kullanabilir. Neler olduğunu ${typed('cliux commands --json')}, birinin her şeyini ${typed('cliux commands <komut> --json')} anlatır.`,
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

  doctor: {
    whole: (count) => `${count} dosya, hepsi paketlendiği gibi`,
    found: { none: 'yok', interactive: 'soruya cevap verilebilir', 'not interactive': 'soruya cevap verecek kimse yok' },
    mend: { node: "Node'un 22.12 ya da daha yeni bir sürümünü kurun.", files: 'Paketlendiği gibi değiller: programı yeniden kurun.', settings: 'Oraya yazılamıyor: klasörün izinlerini değiştirin.', certificates: 'Böyle bir dosya yok: NODE_EXTRA_CA_CERTS değerine bakın.' },
    checks: { cliux: 'cliux', node: 'Node', system: 'Sistem', files: 'Programın dosyaları', settings: 'Ayar klasörü', language: 'Dil', terminal: 'Terminal', proxy: 'Vekil sunucu', certificates: 'Ek sertifikalar' },
  },
}
