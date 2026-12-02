# Guía: publicar la app con reservas en línea

Tiempo aproximado: 20–30 minutos. Todo es gratis con los planes gratuitos de Supabase y Vercel.

## 1. Crear la base de datos (Supabase)
1. Entra a https://supabase.com, crea una cuenta y un **New project** (anota la contraseña de la base de datos).
2. Abre **SQL Editor > New query**, pega TODO el contenido de `supabase/schema.sql` y presiona **Run**.

## 2. Crear el usuario de Kenia
1. **Authentication > Users > Add user > Create new user**: su correo y una contraseña. Marca *Auto Confirm User*.
2. Vuelve al **SQL Editor** y ejecuta esta línea (con el correo de Kenia):
   ```sql
   insert into public.app_owner (user_id) select id from auth.users where email = 'correo-de-kenia@ejemplo.com';
   ```
   Esto la marca como la única persona con acceso a pacientes y citas.
3. **Authentication > Sign In / Providers > Email**: desactiva **Allow new users to sign up** (nadie más debe poder crear cuentas).

## 3. Conectar la app
1. En Supabase: **Project Settings > API**. Copia el *Project URL* y la clave *anon public*.
2. En la carpeta del proyecto copia `.env.example` como `.env` y pega ambos valores.
3. `npm install` y `npm run dev`. Ahora la app pide correo y contraseña (los de Kenia).
   La clave *anon* es pública por diseño; lo que protege los datos son las reglas de la base de datos.

## 4. Publicar en internet (Vercel)
1. Sube el proyecto a un repositorio de GitHub (el archivo `.env` NO se sube, ya está en `.gitignore`).
2. En https://vercel.com: **Add New > Project**, elige el repositorio. En **Environment Variables** agrega
   `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`. Presiona **Deploy**.
3. Vercel te da una dirección como `https://tu-app.vercel.app`. El link para pacientes es esa dirección + `/reservar`.

## 5. Activar las reservas (Kenia)
1. Entra a la app > **Ajustes**: activa "Permitir que mis pacientes agenden", define días, horario, tratamientos con su duración y guarda.
2. Copia el link (botón **Copiar** o **WhatsApp**) y mándalo a sus pacientes.
3. Cada solicitud llega a **Solicitudes** (con un contador). Ahí la **acepta** (queda en el calendario) o la **rechaza** (el horario se libera). Después puede avisarle a la paciente con un botón de WhatsApp.

## Qué pueden y qué no pueden hacer los pacientes
- Pueden: ver qué horarios están libres u ocupados y mandar una solicitud con su nombre y teléfono.
- No pueden: ver nombres ni datos de otras pacientes, ver sus citas anteriores, cambiar, cancelar ni borrar ninguna cita.
- Dos personas no pueden apartar el mismo horario, ni al mismo tiempo: la base de datos lo impide.
- Una solicitud pendiente aparta el horario. Si Kenia la rechaza, se libera.
- Cada teléfono puede tener máximo 2 solicitudes pendientes y hay un tope global de 40, para frenar abusos.

## Límites actuales
- Las notificaciones son manuales (botón de WhatsApp); no se envían mensajes automáticos.
- Las solicitudes nuevas aparecen en la app de Kenia cada 30 segundos o al volver a abrirla.
- La paciente no puede cancelar sola: debe escribirle a Kenia.
