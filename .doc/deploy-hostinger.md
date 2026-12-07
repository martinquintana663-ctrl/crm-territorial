# Despliegue en Hostinger (Shared Hosting / `public_html`)

## 1. Estructura recomendada en el servidor

Separar el código privado un nivel arriba de `public_html/`:

```text
domains/<tu-dominio>/
├── crm_app/               # src/, vendor/, storage/, composer.json, composer.lock, .env
└── public_html/           # Solo el contenido de public/ (index.php, index.html, .htaccess, css/, js/)
```

En `public_html/.htaccess`, descomentar y ajustar la primera línea:

```apache
SetEnv APP_BASE_PATH /home/<usuario>/domains/<tu-dominio>/crm_app
```

## 2. Generar `vendor/` de producción (PHP 8.2, sin `dev`)

`vendor/` está excluido de Git. `composer.json` fija `platform.php = 8.2.12`.

### Opción A — Por SSH en Hostinger (recomendada)
```bash
cd ~/domains/<tu-dominio>/crm_app
composer install --no-dev --optimize-autoloader --no-interaction
```

### Opción B — Empaquetado local (sin SSH en Hostinger)
```bash
# 1. Exportar paquete limpio (excluye tests/, .doc/, .agents/, database_seed.sql, etc.)
git archive --format=zip HEAD -o crm_deploy.zip

# 2. En una carpeta temporal, descomprimir y generar vendor/ de producción
composer install --no-dev --optimize-autoloader --no-interaction
```
> Si corrés `--no-dev` en tu repo local, restaurá luego `phpunit` con `composer install`.

## 3. Variables de entorno (`.env`)

Crear `crm_app/.env` a partir de `.env.example` con `APP_ENV=production` y `APP_DEBUG=false`.
Si `DB_PASS` contiene `#`, espacios o símbolos, encerrarla entre comillas simples (`DB_PASS='Mi#Pass!2026'`) o dobles.
