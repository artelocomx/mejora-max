# Guía Paso a Paso: Despliegue de Aplicaciones a Render

Esta guía te ayudará a recordar cómo tomar una aplicación creada en Google AI Studio, respaldarla en GitHub y finalmente publicarla de forma gratuita en Render.com.

---

## PASO 1: Descargar el código desde Google AI Studio

Tienes dos opciones para sacar el código de la plataforma:

**Opción A (Descarga ZIP - Recomendada si quieres subir los archivos manualmente):**
1. En la parte superior derecha de la interfaz de AI Studio, haz clic en el botón de **Configuración (engrane / tres puntos)**.
2. Selecciona **Download as ZIP** (Descargar como ZIP).
3. Busca el archivo descargado en tu computadora y **descomprímelo** en una carpeta nueva.

**Opción B (Sincronización directa):**
1. En el mismo menú, selecciona **Export to GitHub**.
2. Dale los permisos necesarios a Google AI Studio para crear el repositorio por ti.

---

## PASO 2: Subir tu proyecto a GitHub

*Si usaste la Opción B en el paso anterior, puedes saltarte al Paso 3.*

1. Ve a [github.com](https://github.com/) e inicia sesión en tu cuenta.
2. En el panel izquierdo o superior, haz clic en el botón verde **"New"** (Nuevo Repositorio).
3. Asígnale un nombre a tu repositorio (ejemplo: `mejora-max`), déjalo en **Public** o **Private** y haz clic en **"Create repository"**.
4. En la siguiente pantalla, busca la opción que dice **"uploading an existing file"** (subir archivos existentes) en texto azul.
5. Arrastra y suelta todos los archivos que descomprimiste en el Paso 1 (asegúrate de subir los archivos *dentro* de la carpeta, no la carpeta entera; es crucial que el archivo `package.json` quede en la raíz).
6. Escribe un mensaje de confirmación abajo (ej. "Subida inicial") y haz clic en el botón verde **"Commit changes"**.

---

## PASO 3: Desplegar en Render.com

Render es la plataforma que alojará tu página web en internet y le dará una URL pública.

1. Ve a [render.com](https://render.com/) e inicia sesión (puedes usar tu misma cuenta de GitHub para entrar más rápido).
2. Haz clic en el botón **"New"** (Nuevo) arriba a la derecha y selecciona **"Web Service"** (Servicio Web).
3. Elige la opción **"Build and deploy from a Git repository"**.
4. En la barra lateral derecha que aparece, Render te pedirá conectarse a tu GitHub (si es la primera vez). 
   - Te aparecerá la ventana para instalar la App de Render en GitHub. 
   - Selecciona **"All repositories"** (para no tener que volver a dar permisos en el futuro) o **"Only select repositories"** si prefieres solo darle acceso a la app actual. Haz clic en **Install**.
5. Selecciona el repositorio que creaste en el Paso 2 (ej. `artelocomx/mejora-max`).
6. Llegarás a la pantalla de configuración del servicio. Llena los datos así:
   - **Name:** El nombre de tu sitio (ej. `mejora-max`).
   - **Region:** Déjalo por defecto (ej. *Virginia (US East)*).
   - **Branch:** `main` (o `master`).
   - **Runtime:** `Node`.
   - **Build Command:** `npm install && npm run build` (suele llenarse solo).
   - **Start Command:** `npm run start` (suele llenarse solo, o en algunos casos usa `node dist/server.cjs`).
   - Elige el plan **Free** (Gratis).
7. Desplázate hasta abajo y haz clic en el botón **"Deploy Web Service"**.

---

## PASO 4: Esperar y Probar

1. Serás redirigido a una consola negra ("Logs") donde verás muchas letras pasando. Render está instalando y configurando tu app (esto tarda de 2 a 3 minutos).
2. Espera hasta que veas el mensaje verde que dice: **"Your service is live 🎉"**.
3. Haz clic en el enlace que aparece justo debajo de tu nombre (ej: `https://mejora-max.onrender.com`).
4. ¡Listo! Tu aplicación ya está en línea.

---

### Notas y Consejos Rápidos para el Futuro:

* **Configuración del `base` en Vite:** Si vas a subir tu aplicación a un dominio que está en una subcarpeta (por ejemplo: `tusitio.com/tools/app/`), antes de compilar y descargar debes asegurarte de que en el archivo `vite.config.ts`, la variable `base: '/tools/app/'` esté ajustada. Si vas a usar Render (`app.onrender.com`), el `base` debe ser siempre **`base: '/'`**.
* **Límites de la capa Gratuita de Render:** Las aplicaciones en el plan "Free" se suspenden (duermen) si nadie las visita durante 15 minutos. Cuando alguien vuelva a entrar, la primera carga tardará unos **50 segundos** en responder mientras el servidor "despierta".
* **Actualizaciones:** Si haces cambios en Google AI Studio, solo tienes que descargar tus archivos modificados (ej. `App.tsx` o `server.ts`), subirlos a tu repositorio en GitHub para sobreescribir los viejos, y **Render detectará automáticamente el cambio** y se actualizará solo. No tienes que hacer nada más.
