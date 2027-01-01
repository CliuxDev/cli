// SPDX-License-Identifier: Apache-2.0
/*
  The checker speaks English and is taken as it is, so its sentences are put
  into Turkish here, by their shape. A sentence no line fits is shown in
  English; test/words.test.ts makes the checker say everything it can and
  counts those, so a new one is noticed.
*/
type Line = readonly [RegExp, string]

/** What is wrong with a path, a host or a value: these stand at the end of a longer sentence. */
const PARTS: readonly Line[] = [
  [/^is empty$/, 'boş'],
  [/^is longer than (\d+) letters$/, '$1 harften uzun'],
  [/^spells a letter in two parts \(not Unicode NFC\)$/, 'bir harfi iki parça hâlinde yazıyor (Unicode NFC değil)'],
  [/^has a backslash$/, 'ters eğik çizgi içeriyor'],
  [/^starts with \/$/, '/ ile başlıyor'],
  [/^lies deeper than (\d+) folders$/, '$1 klasörden derinde'],
  [/^has an empty part, "\." or "\.\."$/, 'boş bir bölüm, "." ya da ".." içeriyor'],
  [/^has a letter that is not taken \((.+)\)$/, 'kabul edilmeyen bir harf içeriyor ($1)'],
  [/^must be an object$/, 'bir nesne olmalı'],
  [/^must be one of (.+)$/, 'şunlardan biri olmalı: $1'],
  [/^must be an? array$/, 'bir liste olmalı'],
  [/^must be an? string$/, 'metin olmalı'],
  [/^must be an? (?:number|integer)$/, 'sayı olmalı'],
  [/^must be an? boolean$/, 'true ya da false olmalı'],
  [/^must be a whole number$/, 'tam sayı olmalı'],
  [/^must be over (.+)$/, '$1 sayısından büyük olmalı'],
  [/^must be an \.html file$/, '.html dosyası olmalı'],
  [/^must be 3 to 48 small letters, digits and single hyphens$/, '3 ile 48 arası küçük harf, rakam ve tek tireden oluşmalı'],
  [/^must be three plain numbers, like 1\.0\.0$/, '1.0.0 gibi üç yalın sayı olmalı'],
  [/^must start with a letter and hold letters, digits and _, 40 at most$/, 'harfle başlamalı, harf, rakam ve _ içermeli, en çok 40 karakter'],
  [/^must be a colour like #1a2b3c$/, '#1a2b3c gibi bir renk olmalı'],
  [/^must be a language like en or pt-BR$/, 'en ya da pt-BR gibi bir dil olmalı'],
  [/^must be (.+)$/, '$1 olmalı'],
  [/^does not fit (.+)$/, '$1 kalıbına uymuyor'],
  [/^is shorter than (\d+)$/, '$1 karakterden kısa'],
  [/^is longer than (\d+)$/, '$1 karakterden uzun'],
  [/^is under (.+)$/, '$1 sayısının altında'],
  [/^is over max$/, 'max değerinin üstünde'],
  [/^is over (.+)$/, '$1 sayısının üstünde'],
  [/^needs at least (\d+)$/, 'en az $1 tane ister'],
  [/^takes at most (\d+)$/, 'en çok $1 tane alır'],
  [/^is missing$/, 'eksik'],
  [/^is no field Cliux knows$/, "Cliux'un bildiği bir alan değil"],
  [/^is a name Cliux keeps for itself$/, "Cliux'un kendine ayırdığı bir ad"],
  [/^names neither a widget nor a consolePage$/, 'ne widget ne de consolePage belirtiyor'],
  [/^is larger than defaultSize$/, 'defaultSize değerinden büyük'],
  [/^has the key "(.+)" twice$/, '"$1" anahtarı iki kez var'],
  [/^has "(.+)" twice$/, '"$1" iki kez var'],
  [/^is none of the options$/, 'seçeneklerden biri değil'],
  [/^"(.+)" is no plain host name\. Write api\.example\.org: no https:\/\/, port, path, star or number$/, '"$1" yalın bir sunucu adı değil. api.example.org gibi yazın: https://, port, yol, yıldız ya da sayı olmaz'],
  [/^"(.+)" is not on the public internet$/, '"$1" herkese açık internette değil'],
  [/^"(.+)" belongs to Cliux or to a site on it$/, '"$1" Cliux\'a ya da üzerindeki bir siteye ait'],
]

const LINES: readonly Line[] = [
  [/^is there twice, when capital letters do not count$/, 'büyük küçük harf ayrımı sayılmadığında iki kez var'],
  [/^is a type of file that is not taken\. Taken are (.+)$/, 'kabul edilmeyen bir dosya türü. Kabul edilenler: $1'],
  [/^is over (\d+) MiB$/, '$1 MiB sınırını aşıyor'],
  [/^the folder is empty$/, 'klasör boş'],
  [/^(\d+) files, over (\d+)$/, '$1 dosya var, sınır $2'],
  [/^the files are over (\d+) MiB together$/, 'dosyaların toplamı $1 MiB sınırını aşıyor'],
  [/^the zip is over (\d+) MiB$/, 'zip $1 MiB sınırını aşıyor'],
  [/^there is no manifest\.json at the top of the folder$/, 'klasörün en üstünde manifest.json yok'],
  [/^is not JSON: (.+)$/s, 'JSON değil: $1'],
  [/^slug is "(.+)", and the plugin on Cliux is "(.+)"$/, 'slug "$1", eklentinin Cliux\'taki kimliği ise "$2"'],
  [/^version (\S+) is uploaded already\. An uploaded version never changes; raise the number$/, '$1 sürümü zaten yüklü. Yüklenen sürüm bir daha değişmez; sayıyı artırın'],
  [/^version (\S+) is older than (\S+)$/, '$1 sürümü $2 sürümünden eski'],
  [/^the widget and the console screen name the same file\. Each needs its own$/, 'sayfa bileşeni ile konsol ekranı aynı dosyayı gösteriyor. Her birinin kendi dosyası olmalı'],
  [/^names (.+), which is not there$/, '$1 dosyasını gösteriyor ama dosya yok'],
  [/^does not load (.+), so it cannot read its settings or its data$/, '$1 dosyasını yüklemiyor, bu yüzden ayarlarını ve verisini okuyamaz'],
  [/^is taken by the upload and never opens\. Name an entry with letters, digits, dot, hyphen and _ only$/, 'yüklemede kabul edilir ama hiç açılmaz. Giriş dosyasının adında yalnız harf, rakam, nokta, tire ve _ kullanın'],
  [/^(\S+): the default is no https address$/, '$1: öntanımlı değer bir https adresi değil'],
  [/^is packed into long lines and has no source map\. The reviewer reads the code; send the readable file, or its \.map$/, 'uzun satırlara sıkıştırılmış ve kaynak haritası yok. İnceleyen kişi kodu okur; okunabilir dosyayı ya da .map dosyasını ekleyin'],
  [/^the code names (.+), and network in the manifest does not\. A request there is blocked$/, 'kodda $1 geçiyor ama manifest içindeki network bunu belirtmiyor. Oraya giden istek engellenir'],
  [/^the code looks like it loads (.+), and the manifest declares no tracking\. That alone is a reason to refuse a version$/, 'kod $1 yüklüyor gibi görünüyor ama manifest izleme bildirmiyor. Bu tek başına sürümün reddedilme nedenidir'],
  [/^runs text as code\. It throws for every visitor$/, 'metni kod olarak çalıştırıyor. Her ziyaretçide hata verir'],
  [/^uses cookies or the storage of the browser\. Both throw in a plugin; keep data with cliux\.storage$/, 'çerez ya da tarayıcının saklama alanını kullanıyor. İkisi de eklentide hata verir; veriyi cliux.storage ile saklayın'],
  [/^opens a window or moves the page around it\. Both are blocked; a link goes through cliux\.ui\.openLink$/, 'pencere açıyor ya da çevresindeki sayfayı başka yere götürüyor. İkisi de engellenir; bağlantı cliux.ui.openLink ile verilir'],
  [/^starts a worker, which is blocked$/, 'worker başlatıyor, bu engellenir'],
  [/^has code between <script> tags\. Move it into a \.js file\. In data or in a comment, write (\S+) or leave it out$/, '<script> etiketleri arasında kod var. Bir .js dosyasına taşıyın. Veride ya da yorumda geçiyorsa $1 yazın ya da çıkarın'],
  [/^is saved as UTF-16, so a browser reads something else in it than the upload does\. Save it as UTF-8$/, 'UTF-16 olarak kaydedilmiş, bu yüzden tarayıcı onda yüklemenin gördüğünden başka bir şey okur. UTF-8 olarak kaydedin'],
  [/^has tags inside of tags, over and over, and cannot be read\. Write it again without them$/, 'etiketlerin içinde tekrar tekrar başka etiketler var, bu yüzden okunamıyor. Onlar olmadan yeniden yazın'],
  [/^looks for elements before (\S+) has them: it is loaded in the head and runs at once\. Load it with (<script .+>), or at the end of the body$/, '$1 içindeki öğeleri daha oluşmadan arıyor: head içinde yükleniyor ve hemen çalışıyor. $2 ile ya da body sonunda yükleyin'],
  [/^has settings and never calls settings\.get\(\)\. settings\.onChange only tells of changes in the editor, so a visitor would see none of what the owner set$/, 'ayarları var ama settings.get() hiç çağrılmıyor. settings.onChange yalnız düzenleyicideki değişiklikleri bildirir; ziyaretçi, site sahibinin seçtiklerinin hiçbirini görmez'],
  [/^there is more of this\. Put these right first$/, 'bunlardan daha var. Önce bunları düzeltin'],
  [/^loads (.+)\. Every script ships in the bundle$/, '$1 yüklüyor. Her betik paketin içinde gelir'],
  [/^loads (.+)\. Only (.+) starts with \/; name your own files from where the page lies$/, '$1 yüklüyor. Yalnız $2 / ile başlar; kendi dosyalarınızı sayfanın bulunduğu yere göre yazın'],
  [/^has onclick= or the like\. Add the listener in a \.js file$/, 'onclick= ya da benzeri var. Dinleyiciyi bir .js dosyasında ekleyin'],
  [/^has <base>, which moves every path of the page$/, '<base> var, sayfadaki bütün yolları kaydırır'],
  [/^has a javascript: address$/, 'javascript: ile başlayan bir adres var'],
  [/^moves on by itself\. A frame that moves loses its line to Cliux$/, 'kendiliğinden başka sayfaya geçiyor. Yer değiştiren çerçeve Cliux ile bağını kaybeder'],
  [/^has a frame or an object inside, which is blocked$/, 'içinde çerçeve ya da nesne var, bu engellenir'],
  [/^can run (.+) before (\S+) is there\. Load the SDK first, with a plain (.+): no async, no defer, no type$/, '$1 dosyasını $2 gelmeden çalıştırabilir. Önce SDK\'yı yalın bir $3 ile yükleyin: async, defer ve type olmadan'],
  [/^stops before its first line where (.+) loads it \((.+)\)\. A script with import, or with await outside a function, is loaded with (.+)$/s, '$1 onu yüklediğinde ilk satırından önce duruyor ($2). import içeren ya da fonksiyon dışında await kullanan betik $3 ile yüklenir'],
  [/^does not say its language \((.+)\), so a screen reader guesses$/, 'dilini söylemiyor ($1), ekran okuyucu tahmin etmek zorunda kalır'],
  [/^links to (.+)\. A link in the frame opens nothing; call cliux\.ui\.openLink on the click$/, '$1 adresine bağlantı veriyor. Çerçevedeki bağlantı hiçbir şey açmaz; tıklamada cliux.ui.openLink çağırın'],
  [/^asks for (.+), and the folder has no (.+)$/, '$1 istiyor ama klasörde $2 yok'],
  [/^imports "(.+)"\. A browser finds a file only by a path that starts with \.\/; put the library in the folder$/, '"$1" içe aktarıyor. Tarayıcı dosyayı yalnız ./ ile başlayan yoldan bulur; kütüphaneyi klasöre koyun'],
  [/^imports (.+)\. Every script ships in the bundle$/, '$1 içe aktarıyor. Her betik paketin içinde gelir'],
  [/^imports (.+), and the folder does not have it$/, '$1 içe aktarıyor ama klasörde yok'],
  [/^calls alert, confirm or prompt\. The browser shows none of them in a plugin, and confirm\(\) answers no; draw the question in your page$/, 'alert, confirm ya da prompt çağırıyor. Tarayıcı eklentide hiçbirini göstermez, confirm() hayır der; soruyu kendi sayfanızda çizin'],
  [/^calls (\S+), which only the console screen may\. In the widget it answers "not-allowed"$/, '$1 çağırıyor, bunu yalnız konsol ekranı yapabilir. Sayfa bileşeninde "not-allowed" cevabı gelir'],
  [/^the code calls (\S+), which needs "(.+)" in permissions$/, 'kod $1 çağırıyor, bunun için permissions içinde "$2" gerekir'],
  [/^saves without the scope "public", so it goes to "console" and the widget never sees it: (.+)$/, '"public" kapsamını belirtmeden kaydediyor, veri "console" kapsamına gider ve sayfa bileşeni onu hiç görmez: $1'],
  [/^asks for "storage" and no file uses it\. A reviewer asks what for$/, '"storage" izni istiyor ama hiçbir dosya kullanmıyor. İnceleyen kişi nedenini sorar'],
  [/^asks for "site:read-basic" and no file reads context\.site\. A reviewer asks what for$/, '"site:read-basic" izni istiyor ama hiçbir dosya context.site okumuyor. İnceleyen kişi nedenini sorar'],
  [/^declares (.+), and no file names it\. A reviewer asks what for$/, '$1 bildiriyor ama hiçbir dosyada geçmiyor. İnceleyen kişi nedenini sorar'],
  [/^declares tracking and never looks at context\.mode\. Measure only when it is "published"$/, 'izleme bildiriyor ama context.mode değerine hiç bakmıyor. Yalnız "published" iken ölçün'],
  [/^reads (\S+) from installationSettings\. Those reach the console screen only$/, "installationSettings içinden $1 okuyor. Bunlar yalnız konsol ekranına ulaşır"],
]

/** Sentences that begin with the name of a field, or with "the path". */
const LED: readonly Line[] = [
  [/^the path (.+)$/, 'yol '],
  [/^(\S+) the path (.+)$/, '$1: yol '],
  [/^(\S+) (.+)$/, '$1: '],
]

function put(what: string, lines: readonly Line[]): string | null {
  const line = lines.find(([shape]) => shape.test(what))
  return line ? what.replace(...line) : null
}

export function findingInTurkish(what: string): string {
  const whole = put(what, LINES)
  if (whole) return whole
  for (const [shape, before] of LED) {
    const found = shape.exec(what)
    const rest = found && put(found.at(-1)!, PARTS)
    if (rest) return before.replace('$1', found[1]!) + rest
  }
  return what
}
