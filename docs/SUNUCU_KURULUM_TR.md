# Sunucuya (VPS) kurulum

Sunucuya kaynak kod kopyalanmaz. Yalnızca `deploy/` klasöründeki dosyalar gerekir; uygulama,
`main` dalına her merge'den sonra [CD](CI_CD.md)'nin yayınladığı imajdan çalışır.

| Parça | Nerede |
| --- | --- |
| Site, veritabanı, e-posta işleri, yedek | VPS |
| Yapay zeka (Ollama) | Kendi bilgisayarınız, VPS ona Tailscale ile ulaşır |

Gerekenler: Ubuntu kurulu bir VPS ve A kaydı VPS'in IP adresini gösteren bir alan adı.

## 1. Sunucuyu hazırla

```bash
ssh root@SUNUCU_IP
apt update && apt upgrade -y
curl -fsSL https://get.docker.com | sh
ufw allow OpenSSH && ufw allow 80 && ufw allow 443 && ufw enable
mkdir -p /opt/qualt
```

SSH'ye şifre yerine anahtarla girin ve şifreli girişi kapatın.

## 2. Dosyaları gönder

Kendi bilgisayarında, proje klasöründe:

```bash
scp deploy/compose.prod.yml deploy/Caddyfile deploy/nginx.conf deploy/.env.example root@SUNUCU_IP:/opt/qualt/
```

## 3. Ayarları yaz

Sunucuda:

```bash
cd /opt/qualt
cp .env.example .env && chmod 600 .env
openssl rand -hex 32    # DJANGO_SECRET_KEY için
openssl rand -hex 32    # DB_PASSWORD için
nano .env
```

- `IMAGE_TAG`: GitHub → **Actions → CD** → son başarılı çalışmadaki `sha-...` etiketi.
- Geliştirmede kullandığınız şifreleri burada kullanmayın.
- `DB_PASSWORD` ilk açılışta veritabanına yazılır; sonradan yalnızca `.env` içinde değiştirmek yetmez.

## 4. Başlat

İmaj gizliyse önce bir kez giriş yapın (GitHub'da yalnızca `read:packages` yetkili bir token ile):

```bash
docker login ghcr.io -u GITHUB_KULLANICI_ADI
```

```bash
docker compose -f compose.prod.yml --profile caddy up -d
docker compose -f compose.prod.yml ps
```

`migrate` işini bitirip durur, diğerleri `running` olmalı. HTTPS sertifikası kendiliğinden alınır.

### Sunucuda nginx ile çalışan başka siteler varsa

80 ve 443 portları dolu olduğu için Caddy açılmaz; `--profile caddy` yazmadan başlatın.
Güncellemelerde de yazmayın. Mevcut nginx'e yeni bir site eklenir, diğerlerine dokunulmaz:

```bash
docker compose -f compose.prod.yml up -d
sed "s/SITE_DOMAIN/obs.ornek.com/" nginx.conf > /etc/nginx/sites-available/qualt
ln -s /etc/nginx/sites-available/qualt /etc/nginx/sites-enabled/qualt
nginx -t && systemctl reload nginx
certbot --nginx -d obs.ornek.com
```

`nginx -t` hata verirse `reload` çalışmaz ve diğer siteler etkilenmez.

## 5. İlk yönetici hesabı

```bash
docker compose -f compose.prod.yml exec web python manage.py createsuperuser
docker compose -f compose.prod.yml exec web python manage.py shell -c "from accounts.models import User; print(User.objects.filter(email='SENIN@EPOSTAN').update(role='ADMIN'))"
```

İkinci komut `1` yazmalı. Diğer hesapları siteden, yönetici olarak açın.
Demo hesap komutları sunucuda bilerek çalışmaz: şifreleri herkese açık.

## 6. Yapay zekayı bağla

1. VPS'e ve kendi bilgisayarınıza [Tailscale](https://tailscale.com/download) kurup aynı hesapla girin.
2. Kendi bilgisayarınızda, Ollama açıkken:

   ```bash
   tailscale serve --bg --tcp=11434 tcp://localhost:11434
   tailscale ip -4
   ```

3. Çıkan `100.` ile başlayan adresi sunucudaki `.env` içinde `OLLAMA_BASE_URL=http://100.x.x.x:11434` yapın.
4. Sunucuda deneyin: `curl http://100.x.x.x:11434/api/tags` model listesini göstermeli.
5. `docker compose -f compose.prod.yml up -d`

`tailscale funnel` kullanmayın ve modemden port açmayın: Ollama'nın şifresi yoktur.
Bilgisayar kapalıyken asistan "şu anda kullanılamıyor" der, sitenin geri kalanı çalışır.

## Güncelleme

`.env` içindeki `IMAGE_TAG` değerini yeni etiketle değiştirin, sonra:

```bash
docker compose -f compose.prod.yml exec db sh -c 'pg_dump -U $POSTGRES_USER -Fc $POSTGRES_DB' > backups/guncelleme-oncesi.dump
docker compose -f compose.prod.yml --profile caddy up -d
```

Sorun çıkarsa eski etikete dönün. Yeni sürüm veritabanı tablolarını değiştirdiyse yedeği de geri yükleyin.

## Yedek

Her gün `/opt/qualt/backups/` içine bir yedek alınır, son 14 gün saklanır. Sunucu tümden kaybolursa
bunlar da gider; düzenli olarak kendi bilgisayarınıza da indirin:

```bash
scp -r root@SUNUCU_IP:/opt/qualt/backups ./qualt-yedek
```

Geri yükleme (**şu anki verinin yerine yedektekini koyar**):

```bash
docker compose -f compose.prod.yml stop web worker scheduler
docker compose -f compose.prod.yml exec -T db sh -c 'pg_restore -U $POSTGRES_USER -d $POSTGRES_DB --clean --if-exists' < backups/2026-12-26.dump
docker compose -f compose.prod.yml up -d
```

## Sorun olursa

```bash
docker compose -f compose.prod.yml logs --tail=50 web
docker compose -f compose.prod.yml logs --tail=50 caddy
```

| Belirti | Bakılacak yer |
| --- | --- |
| HTTPS açılmıyor | Alan adının A kaydı, 80 ve 443 portları |
| `400 Bad Request` | `.env` içindeki `SITE_DOMAIN`, tarayıcıdaki adresle aynı mı |
| E-posta gitmiyor | `worker` ve `web` logları, `EMAIL_*` değerleri |
| `Too many failed sign-in attempts` | 15 dakika bekleyin |
