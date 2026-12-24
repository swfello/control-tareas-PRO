# Control de Tareas PRO

PWA responsive para administración docente de grupos, alumnos, tareas y entregas, con portal de consulta mensual y generación de poster 1080×1920.

## 1. Requisitos
- Proyecto Supabase gratuito o de pago.
- Navegador moderno. Para instalación PWA se requiere HTTPS (localhost también funciona).
- Un usuario docente creado en Supabase Authentication.

## 2. Configurar la base de datos
1. Crea un proyecto en https://supabase.com/.
2. Abre **SQL Editor** y ejecuta `supabase/schema.sql`.
3. En **Project Settings > API**, copia Project URL y `anon` / publishable key.
4. Edita `config.js` y sustituye `SUPABASE_URL` y `SUPABASE_ANON_KEY`.
5. En **Authentication > Users**, crea la cuenta del docente (correo y contraseña).
6. En Authentication > URL Configuration, agrega los dominios de producción y localhost a Site URL / Redirect URLs.

> Seguridad: la aplicación utiliza Supabase Auth y Row Level Security. Nunca publiques la clave `service_role`. Los alumnos consultan mediante un código aleatorio y una función SQL que devuelve únicamente el resumen mensual. Comparte los códigos de forma privada.

## 3. Ejecutar localmente
No abras `index.html` con doble clic: los módulos ES y el service worker requieren servidor local.

Con Python:
```bash
python -m http.server 8080
```
Abre `http://localhost:8080`.

O con Node:
```bash
npx serve .
```

## 4. Desplegar
Sube la carpeta completa a un hosting estático con HTTPS, por ejemplo:
- Netlify: arrastra la carpeta al panel de deploy.
- Cloudflare Pages: conecta el repositorio y usa la raíz como directorio de publicación.
- Vercel: proyecto estático, sin comando de build y output `.`.

Después agrega el dominio en Supabase Authentication URL Configuration. Si actualizas recursos, cambia `CACHE_NAME` en `service-worker.js` para invalidar caché anterior.

## 5. Instalar en Android
1. Abre el dominio HTTPS en Chrome.
2. Menú ⋮ > **Instalar aplicación** o **Agregar a pantalla principal**.
3. Acepta. Se abrirá en ventana independiente.

## 6. Convertir en APK
La opción recomendada para empaquetar una PWA es **PWABuilder**:
1. Despliega primero la PWA en HTTPS.
2. Abre https://www.pwabuilder.com/ e introduce la URL.
3. Revisa manifest, iconos y service worker.
4. Selecciona Android / Package for stores y sigue la generación de TWA.
5. Firma el paquete con tu keystore y prueba el APK/AAB en dispositivos reales antes de distribuirlo.

También puede usarse Bubblewrap (TWA) desde Node.js. Una PWA instalada desde Chrome no necesita APK para funcionar.

## 7. Funciones incluidas
- Inicio de sesión docente por correo y contraseña.
- Gestión de grupos y asignaturas.
- Alta de alumnos, fotografía y código individual.
- Alta de tareas por fecha y grupo.
- Registro masivo de entregas por tarea.
- Resumen mensual del alumno mediante código.
- Poster de 1080×1920, descarga PNG y Web Share API.
- Acceso directo para compartir texto por WhatsApp.
- Exportación CSV y vista de impresión para guardar como PDF.
- Manifest, iconos, service worker y caché de la interfaz.

## 8. Alcance y siguientes mejoras antes de producción
Esta entrega es una base funcional desplegable, no una certificación de producción. Antes de usarla con datos escolares reales:
- Define aviso de privacidad, consentimiento y política de retención de fotografías.
- Prueba las políticas RLS con dos cuentas docentes distintas.
- Configura límites de acceso y monitoreo de Supabase.
- Implementa recuperación de contraseña y gestión de docentes.
- Añade bitácora de auditoría, respaldos y pruebas automatizadas.
- Para modo offline real de captura, agrega una cola de sincronización IndexedDB; el service worker actual conserva la interfaz, pero las operaciones de base de datos requieren conexión.
- Considera usar códigos de alumno de un solo uso o autenticación individual si el resumen contiene datos sensibles.

## Estructura
```text
control-tareas-pro/
├── index.html
├── style.css
├── app.js
├── config.js
├── manifest.json
├── service-worker.js
├── icons/
│   ├── icon-192.png
│   └── icon-512.png
├── supabase/
│   └── schema.sql
└── README.md
```
