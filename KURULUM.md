# ERO UC kurulum

Bilgisayardan yapman kolay olur. Cloudflare, GitHub ve Google hesabı yeterli.

## 1. Siteyi yayına al
1. ZIP'i klasöre çıkar. github.com'da **private** (gizli) yeni bir depo aç: `ero-uc`.
2. Depoda "uploading an existing file" bağlantısına bas, klasörün **içindekileri** sürükle, kaydet.
3. dash.cloudflare.com > Workers & Pages > Create > GitHub deposunu bağla > `ero-uc` seç.
4. Proje adı `ero-uc`, deploy komutu `npx wrangler deploy` olsun. Yayınla.
   Veritabanı ve tablolar kendiliğinden oluşur. Adresin: `https://ero-uc.HESABIN.workers.dev`

## 2. E-posta kodlarını aç (Gmail ile)
1. script.google.com > Yeni proje. `google-mail/Code.gs` içeriğini yapıştır.
2. `KEY` satırına uzun, rastgele bir metin yaz.
3. Dağıt > Yeni dağıtım > Web uygulaması. "Şu kullanıcı olarak yürüt: Ben", "Erişimi olanlar: Herkes".
4. Çıkan `https://script.google.com/.../exec` adresini kopyala.

## 3. Google ile girişi aç
1. console.cloud.google.com > yeni proje > Google Auth Platform: uygulama adı ERO UC, kitle "External".
2. Clients > Create client > Web application.
3. Authorized redirect URI: `https://SITE-ADRESIN/auth/google/callback`
4. Client ID ve Client secret'ı kopyala. Audience bölümünden uygulamayı yayınla (Publish app).

## 4. Gizli ayarları Cloudflare'e gir
Worker > Settings > Variables and Secrets. Hepsini **Secret** olarak ekle:

| Ad | Değer |
|---|---|
| ADMIN_EMAIL | Yönetici olacak e-posta adresin |
| MAIL_URL | 2. adımdaki /exec adresi |
| MAIL_KEY | 2. adımdaki KEY metni |
| GOOGLE_CLIENT_ID | 3. adımdan |
| GOOGLE_CLIENT_SECRET | 3. adımdan |

Bunları GitHub'a, sohbete veya başka birine yazma.

## 5. Mağazayı doldur
1. Sitede ADMIN_EMAIL adresinle giriş yap, `/admin` adresini aç.
2. Ayarlar: ödeme bilgisini yaz. Boşken satış kapalıdır.
3. Ürünler: fiyatı gir, kodları her satıra bir tane olacak şekilde ekle.
4. Sipariş gelince parayı kontrol et, Siparişler > "Ödeme geldi". Kod otomatik teslim edilir.

## 6. Google'da görünmek
Search Console'a siteyi ekle, doğrulama kodunu Admin > Ayarlar'a yaz, `sitemap.xml` gönder.
Ne zaman dizine ekleneceğine Google karar verir.

## Bilmen gerekenler
- Kartla ödeme yok. PayTR veya iyzico gibi bir firmayla sözleşmen olunca eklenir.
- Gmail'in günlük gönderim sınırı vardır. Sipariş çoğalırsa ayrı e-posta servisi gerekir.
- Satışa başlamadan mesafeli satış sözleşmesi, iade koşulları, KVKK metni ve vergi kaydı için bir muhasebeci veya avukata danış.
- Bilgisayarında denemek için: Node 22.13+ kur, `node dev.mjs` yaz. E-postalar ekrana yazılır.
