# Agenda Cosmetología

App en React (Vite) para gestionar pacientes, historia clínica y citas.

## Cómo correrla en Visual Studio Code
1. Instala Node.js 18 o superior (https://nodejs.org).
2. Abre esta carpeta en VS Code (Archivo > Abrir carpeta).
3. En la terminal de VS Code (Ctrl+`):
   ```
   npm install
   npm run dev
   ```
4. Abre la dirección que aparece (normalmente http://localhost:5173).

Para generar la versión de producción: `npm run build` (queda en `dist/`).

## Funciones
- **Pacientes**: alta, edición, búsqueda y borrado. Campos: Nombre Completo, Edad, Fecha de inicio de consulta, Número, Número de caso de emergencia, Placas térmicas, Correo y Notas.
- **Importar desde Excel (.xlsx)**: botón "Importar Excel", con plantilla descargable, vista previa y omisión de nombres repetidos. También puedes exportar tus pacientes a Excel.
- **Historia clínica**: línea de tiempo de sesiones por paciente (fecha, tratamiento, productos, placas térmicas, observaciones).
- **Calendario**: vista mensual, agenda del día, crear/editar citas, **reagendar**, completar, cancelar, aviso de empalme de horarios.
- **Sin empalmes**: no permite agendar ni reagendar dos citas que se crucen (considera hora y duración) y muestra "Ya se encuentra ocupado este espacio". Las citas canceladas liberan el horario.
- **Pagos**: precio por cita, anticipo (50% con un toque), liquidación del saldo o pago completo, con método y fecha. Pestaña "Pagos" con total cobrado del mes y por cobrar, y estado de pago en calendario y ficha del paciente.
- Diseño pastel, minimalista y responsive (menú lateral en escritorio, barra inferior en móvil).

- **Reservas en línea**: link `/reservar` para pacientes (ven solo horarios libres), solicitudes que Kenia acepta o rechaza, ajustes de horario y tratamientos. Ver **GUIA-RESERVAS.md** para publicarlo con Supabase + Vercel.

## Datos
Sin variables de Supabase (`.env`) la app corre en **modo demostración**: todo se guarda en el navegador y el link de reservas solo funciona en ese mismo navegador. Con Supabase configurado, los datos viven en la nube y se comparten entre dispositivos y con la página de reservas (ver GUIA-RESERVAS.md).
