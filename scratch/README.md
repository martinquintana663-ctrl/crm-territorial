# scratch

## Resumen
Colección de scripts utilitarios de ejecución directa (PHP y Node.js) utilizados para tareas puntuales de mantenimiento local, inspección de base de datos, ejecución manual de migraciones SQL, validación de sintaxis y refactorización masiva de archivos de vistas en `public/js/views/`. Ningún archivo expone APIs reutilizables ni es importado por el runtime principal de la aplicación.

## Interfaz (Interface)
- `check_syntax.js`: script CLI Node.js que valida la sintaxis JavaScript de `personas.js`, `gestiones.js`, `encuestas.js`, `responder-encuesta.js` y `campanas.js` en `public/js/views/` eliminando sentencias `import`/`export` y compilando el código con `new Function(code)` `[check_syntax.js:new Function]`.
- `check_users.php`: script PHP CLI que consulta `usuarios` junto con `roles` e imprime cada registro por salida estándar `[check_users.php:$stmt]`.
- `clean_sidebar.js`: script CLI Node.js que recorre archivos `.js` en `viewsDir` y elimina enlaces `<a href="/usuarios">...</a>` mediante la expresión regular `regex` `[clean_sidebar.js:regex]`.
- `list_tables.php`: script PHP CLI que ejecuta `DESCRIBE` sobre las tablas `notas_persona`, `visitas` y `entregas_beneficios` e imprime sus esquemas `[list_tables.php:$q]`.
- `merge_js.js`: script CLI Node.js que extrae paneles HTML y lógica JS de `usuarios.js` (`usuariosPath`) y los inserta en `configuracion.js` (`configPath`) `[merge_js.js:newConfigContent]`.
- `run_migration.php`: script PHP CLI que carga y ejecuta `../src/Shared/Infrastructure/Database/migrations/06_encuestas_sondeos.sql` (`$sqlFile`) contra MySQL `[run_migration.php:$sqlFile]`.
- `run_migration_07.php`: script PHP CLI que carga y ejecuta `../src/Shared/Infrastructure/Database/migrations/07_campanas_politicas.sql` (`$sqlFile`) contra MySQL `[run_migration_07.php:$sqlFile]`.
- `update_password.php`: script PHP CLI que actualiza el `password_hash` con `PASSWORD_BCRYPT` para el usuario `admin@esperanza.org` en la tabla `usuarios` `[update_password.php:$stmt]`.
- `update_sidebars.js`: script CLI Node.js que inserta el enlace `/encuestas` (`encuestasLink`) después de `/agenda` en las vistas `.js` de `../public/js/views` `[update_sidebars.js:encuestasLink]`.
- `update_sidebars_campanas.js`: script CLI Node.js que inserta el enlace `/campanas` (`campanasLink`) después de `/encuestas` en las vistas `.js` de `../public/js/views` `[update_sidebars_campanas.js:campanasLink]`.

## Invariantes (Invariants)
- Todos los scripts PHP dependen de credenciales y conexión MySQL fijas en código: `mysql:host=127.0.0.1;port=3307;dbname=crm_territorial`, usuario `root` sin contraseña `[check_users.php:$db]`, `[list_tables.php:$db]`, `[run_migration.php:$db]`, `[run_migration_07.php:$db]`, `[update_password.php:$db]`.
- `check_syntax.js` asume que el directorio de trabajo actual es la raíz del repositorio para resolver la ruta relativa `public/js/views/` `[check_syntax.js:fs.readFileSync]`.
- `clean_sidebar.js` y `merge_js.js` dependen de rutas absolutas de Windows fijas bajo `d:\XAMPP\htdocs\crm_territorial\public\js\views` `[clean_sidebar.js:viewsDir]`, `[merge_js.js:configPath]`, `[merge_js.js:usuariosPath]`.
- `merge_js.js` requiere que existan los marcadores literales `<!-- Panel 1: Usuarios -->`, `<!-- Panel 2: Roles y Accesos -->`, `let allTipos = [];`, `<!-- Tab 2: Organización -->` y `setupTabs();` en `usuarios.js` y `configuracion.js` `[merge_js.js:newConfigContent]`.
- `run_migration.php` y `run_migration_07.php` verifican la existencia previa del archivo SQL con `file_exists($sqlFile)` y lanzan `Exception` si falta `[run_migration.php:$sqlFile]`, `[run_migration_07.php:$sqlFile]`.
- `update_password.php` fija el correo objetivo `admin@esperanza.org` y la contraseña en texto plano `admin123` `[update_password.php:$password]`.
- `update_sidebars.js` evita inserciones duplicadas exigiendo `href="/agenda"` y ausencia de `href="/encuestas"` `[update_sidebars.js:encuestasLink]`.
- `update_sidebars_campanas.js` excluye explícitamente `login.js`, `responder-encuesta.js` y `superadmin.js`, y exige `href="/encuestas"` y ausencia de `href="/campanas"` `[update_sidebars_campanas.js:campanasLink]`.

## Efectos Secundarios (Side Effects)
- Lectura de archivos en `public/js/views/` y escritura de resultados de validación en `stdout`/`stderr` `[check_syntax.js:fs.readFileSync]`.
- Consultas `SELECT` sobre `usuarios` y `roles` y `DESCRIBE` sobre `notas_persona`, `visitas` y `entregas_beneficios` en la base de datos `crm_territorial`, exponiendo datos (incluido `password_hash`) por `stdout` `[check_users.php:$stmt]`, `[list_tables.php:$q]`.
- Ejecución de sentencias SQL DDL/DML de `06_encuestas_sondeos.sql` y `07_campanas_politicas.sql` sobre la base de datos `crm_territorial` `[run_migration.php:$db->exec]`, `[run_migration_07.php:$db->exec]`.
- Mutación directa de `usuarios.password_hash` para `email = 'admin@esperanza.org'` en la base de datos `crm_territorial` `[update_password.php:$stmt]`.
- Sobrescritura en disco de archivos `.js` de vistas en `public/js/views/` (`configuracion.js` y vistas con barra lateral) mediante `fs.writeFileSync` `[clean_sidebar.js:fs.writeFileSync]`, `[merge_js.js:fs.writeFileSync]`, `[update_sidebars.js:fs.writeFileSync]`, `[update_sidebars_campanas.js:fs.writeFileSync]`.

## Verificación
- Run: `vendor/bin/phpunit`
