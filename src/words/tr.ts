// SPDX-License-Identifier: Apache-2.0
import type { Words } from './index.ts'
import { findingInTurkish } from './tr-findings.ts'

export const tr: Words = {
  failed: 'Yapılmadı.',
  next: 'Sıradaki:',

  help: {
    about: 'Terminalden Cliux: eklenti geliştir, sayfa kodunu denetle, form gönderimini dene.',
    usage: 'Kullanım:',
    command: 'komut',
    flags: 'seçenekler',
    flagsTitle: 'Seçenekler',
    commands: 'Komutlar',
    everywhere: 'Her komutla',
    examples: 'Örnekler',
    unless: 'yazılmazsa:',
    more: 'Biri hakkında daha fazlası: cliux <komut> --help',
    shared: { help: 'Komutun yardımını göster', json: 'Programlar için tek bir JSON belgesiyle cevap ver', lang: 'Bu dilde konuş', version: 'Sürümü göster' },
  },

  commands: {
    'plugins init': {
      summary: 'Kendi klasöründe yeni bir eklenti başlat',
      input: { folder: 'Nereye konacağı; yazılmazsa eklentinin adını alır', name: 'Eklentinin adı', kind: 'Ne göstereceği: sayfada bir bileşen, konsolda bir ekran ya da ikisi' },
    },
    'plugins dev': {
      summary: 'Eklentiyi bu bilgisayarda, hesap açmadan dene',
      input: { folder: 'Eklentinin klasörü', port: 'Sayfanın portu; yazılmazsa 4600 ve sonrasındaki ilk boş port', open: 'Sayfayı tarayıcında aç' },
    },
    'plugins check': {
      summary: 'Eklentiyi, yükleme sırasındaki kurallarla denetle',
      input: { folder: 'Eklentinin klasörü', slug: "Eklentinin Cliux'taki kimliği", after: 'Yüklediğin son sürüm' },
    },
    'plugins pack': {
      summary: 'Eklentiyi denetle ve yükleme için paketle',
      input: { folder: 'Eklentinin klasörü', out: 'Yazılacak zip; belirtilmezse <kimlik>-<sürüm>.zip', slug: "Eklentinin Cliux'taki kimliği", after: 'Yüklediğin son sürüm' },
    },
    'code check': {
      summary: 'Sayfa kodunu siteye ulaşmadan denetle',
      input: { folder: 'Sitenin kod klasörü' },
    },
    'webhooks send': {
      summary: 'Bu bilgisayardaki bir programa imzalı deneme gönderimi yolla',
      input: { url: 'Programının bu bilgisayardaki adresi', body: 'Örneğin yerine gönderilecek JSON dosyası', dryRun: 'Ne gönderileceğini göster, hiçbir şey gönderme' },
    },
    'webhooks verify': {
      summary: 'Sana gelen bir gönderimin imzasını denetle',
      input: { signature: 'X-Cliux-Signature başlığında gelen değer', body: 'Gövdenin geldiği hâliyle durduğu dosya; standart girdi için -', tolerance: 'En çok kaç saniyelik olabileceği; 0 yalnız bu saniyeyi kabul eder' },
    },
    doctor: { summary: 'Bu bilgisayarda programa gerekenler var mı, bak', input: {} },
    completion: { summary: 'Komutları Tab tuşuyla tamamlayan betiği yaz', input: { shell: 'Kullandığın kabuk' } },
    commands: { summary: 'Bütün komutları listele; --json ile girdisi ve çıktısıyla', input: {} },
  },

  usage: {
    unknownCommand: (said) => (said ? `"${said}" diye bir komut yok.` : 'Komut eksik.'),
    groupAlone: (group) => `"${group}" tek başına yetmez, ardından bir komut daha gerekir.`,
    unknownFlag: (flag, close) => `Burada ${flag} diye bir seçenek yok.${close ? ` ${close} mi demek istedin?` : ''}`,
    flagValue: (flag) => `${flag} için değer eksik ya da bu seçenek değer almıyor.`,
    tooMany: (word) => `"${word}" fazladan yazılmış.`,
    missing: (name) => `${name} eksik.`,
    oneOf: (name, choices) => `${name} şunlardan biri olabilir: ${choices}.`,
    badValue: (name, value) => `"${value}", ${name} için uygun değil.`,
  },

  refusals: {
    usage: ({ what }) => String(what),
    cancelled: () => 'Durdurdun. Hiçbir şey değişmedi.',
    unexpected: ({ report }) => `Programın kendisinde bir hata oldu. Raporu şurada: ${report}. Kimseye gönderilmedi; bize yazarsan ekleyebilirsin.`,
    check_failed: ({ count }) => `Düzeltilecek ${count} şey var.`,
    check_unavailable: ({ why }) => `Denetlenemedi: ${why}`,
    folder_not_empty: ({ folder }) => `${folder} klasörü boş değil. Başka bir klasör adı ver.`,
    folder_missing: ({ folder }) => `${folder} diye bir klasör yok.`,
    cannot_write: ({ file, why }) => `${file} yazılamadı: ${why}`,
    manifest_invalid: ({ why }) => `manifest.json henüz kullanılamıyor: ${why}`,
    port_in_use: ({ port }) => `${port} portunu başka bir program kullanıyor.`,
    not_local: ({ url }) => `${url} bu bilgisayarda değil. Deneme gönderimi yalnız localhost adresine gider.`,
    no_answer: ({ url, why }) => `${url} cevap vermedi: ${why}`,
    receiver_refused: ({ status }) => `Programın ${status} cevabını verdi. Cliux yalnız 200 ile 299 arasını teslim edilmiş sayar.`,
    signature_mismatch: ({ why }) => String(why),
    not_healthy: ({ names }) => `Düzeltilecekler: ${names}.`,
  },

  init: {
    name: 'Eklentinin adı ne?',
    nameExample: 'Fiyat listesi',
    nameLength: '2 ile 60 harf arası',
    kind: 'Ne göstersin?',
    kinds: { both: 'Sayfada bir bileşen ve onu yönetmek için konsolda bir ekran', widget: 'Sayfada bir bileşen', console: 'Konsolda bir ekran' },
    noSlug: (name) => `"${name}" adından en az 3 harf ya da rakamlık bir kimlik çıkmıyor ya da çıkan kimliği Cliux kendine ayırmış. Başka bir ad seç.`,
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
    notInside: "Zip'i eklenti klasörünün dışına yaz, yoksa bir sonraki paketin içine girer.",
    otherFile: 'bu adda zip olmayan bir dosya var',
    done: 'Paketlendi:',
  },

  dev: {
    ready: 'Eklentinin adresi:',
    stop: 'Kaydettiğin her değişikliği izler. Ctrl+C ile durur.',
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
      secret: ({ whose }) => `içinde anahtar var (${whose}). Sayfanın kodunu her ziyaretçi okuyabilir; anahtarı alındığı yerde sil`,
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
    needsSecret: (name) => `Bağlantının imza anahtarını ${name} ortam değişkenine koy. Seçenek olarak hiç alınmaz.`,
    badBody: (file, why) => `${file} kullanılamıyor: ${why}`,
    needsBody: 'Gövdeyi --body <dosya> ile ver ya da boruyla aktar.',
    tooSlow: (seconds) => `${seconds} saniye içinde cevap gelmedi`,
    sent: (url, status, milliseconds) => `${url} ${milliseconds} ms içinde ${status} cevabını verdi.`,
    valid: (seconds) => `İmza doğru. ${seconds} saniye önce atılmış.`,
    verdicts: {
      valid: '',
      not_a_signature: 'Bu bir Cliux imzası değil. İmza şöyle görünür: t=1767200000,v1=...',
      other_secret_or_body: 'İmza tutmuyor. Ya anahtar başka ya da gövde, gelen gövdenin birebir aynısı değil.',
      too_old: 'İmza doğru ama çok eski. Biri eski bir gönderimi yeniden yolluyor olabilir.',
      from_the_future: 'İmza doğru ama gelecekten. Bu bilgisayarın saatine bak.',
    },
  },

  doctor: { cliux: 'cliux', node: 'Node', system: 'Sistem', files: 'Programın dosyaları', settings: 'Ayar klasörü', language: 'Dil', terminal: 'Terminal', proxy: 'Vekil sunucu', certificates: 'Ek sertifikalar' },
}
