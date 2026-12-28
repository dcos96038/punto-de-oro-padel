# Punto de Oro

Aplicación de Next.js para organizar turnos de un grupo de pádel. Usa Node.js 24, SQLite en desarrollo local y Vercel Blob privado en producción.

## Uso local

1. Ejecutar `npm ci`.
2. Si no existe `.env.local`, generar la contraseña con `echo "ADMIN_PASSWORD=$(openssl rand -hex 20)" > .env.local`. Agregar `DEMO=true` antes del primer inicio para incluir jugadores y un turno de ejemplo.
3. Ejecutar `npm run dev` y abrir http://localhost:3000.
4. Iniciar sesión como `admin` con la contraseña configurada. El menú Administrador permite quitar los ejemplos. El botón Nuevo turno publica el turno en la página. Compartir permite copiar el enlace o abrir WhatsApp para enviar el anuncio.

Los horarios son de Argentina. La inscripción es individual. Elegir Hoy, Mañana o una fecha manual. Cada cancha admite dos parejas y el turno puede incluir una pareja adicional. Con el cupo completo el administrador puede sortear las parejas, repetir el sorteo o deshacerlo para cambiar la lista. El ranking individual se ordena por victorias y luego por porcentaje de victorias. Los descansos y partidos sin resultado no cuentan.

Un invitado conserva acceso por 30 días en su navegador y puede registrarse desde su perfil. Para recuperar un perfil sin cuenta o vincular uno creado manualmente, el administrador abre Jugadores, selecciona el perfil y pulsa Generar enlace de invitación y luego Compartir por WhatsApp. Enviar únicamente al jugador en un chat privado. El enlace permite elegir usuario y contraseña. Vence a las 24 horas o al generar otra invitación y solo se consume cuando el registro se completa. También se puede usar el código desde Reclamar este perfil. No hay recuperación por correo.

## Dinámicas

El administrador puede cambiar la dinámica antes de registrar resultados, sin alterar el sorteo inicial.

- **El ganador se queda** es el formato predeterminado para turnos nuevos. Registrar los resultados por cancha en el orden en que terminan los partidos. La pareja en espera entra en lugar de la perdedora, que pasa a esperar. Sin suplentes hay revancha. Cada resultado actualiza el ranking. Deshacer el último resultado restaura la posición anterior. Finalizar turno cierra la carga.
- **Rondas fijas** conserva el formato anterior. Con una pareja adicional se enfrentan todas contra todas y cada pareja descansa una ronda. Sin pareja adicional hay un partido por cancha.
- **Parejas cambiantes** toma los grupos de cuatro de las rondas fijas y propone las tres combinaciones de compañeros de cada grupo. La preferencia de lado se usa en el sorteo inicial. Dejar sin resultado los partidos que no se jugaron.

## Cierre y sorteos

La duración predeterminada es de 90 minutos, incluso para los turnos anteriores. Se puede ajustar entre 15 y 720 minutos antes del cierre. Al llegar la hora de fin en Argentina, el turno pasa al Historial y el enlace compartido muestra el cierre. El mensaje de WhatsApp ya enviado conserva su texto original. La carga y la corrección de resultados siguen disponibles para turnos sorteados.

Cada sorteo nuevo guarda las parejas y la hora del servidor en el historial público del turno. Anular un sorteo permite cambiar la lista sin eliminar las parejas anteriores. Los turnos cancelados quedan en el Historial. Si un turno tenía parejas antes de incorporar el registro, se muestran como primer sorteo sin hora conocida.

## Publicación

El proyecto de Vercel `punto-de-oro-padel` requiere `ADMIN_PASSWORD` y `BLOB_READ_WRITE_TOKEN` en producción. El segundo se configura al conectar el almacén privado. Mantener `DEMO` desactivado. Vercel está conectado al repositorio privado `dcos96038/punto-de-oro-padel`. Los cambios enviados a `main` se despliegan automáticamente en [producción](https://punto-de-oro-padel-eight.vercel.app). No copiar el token de producción al entorno local.

El estado del grupo se guarda en `club.json` con lectura directa y escritura condicional por ETag para evitar sobrescribir cambios concurrentes. La base SQLite local es independiente. Los nombres, turnos y resultados son visibles para cualquiera con acceso al sitio.

## Pruebas

Ejecutar `npm test` para las reglas del sorteo y las estadísticas. Después de compilar, ejecutar `npm run test:e2e` con Google Chrome instalado y el puerto 3134 disponible. La prueba usa una base temporal independiente.
