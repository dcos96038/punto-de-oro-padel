# Punto de Oro

Aplicación de Next.js para organizar turnos de un grupo de pádel. Usa Node.js 24, SQLite en desarrollo local y PostgreSQL de Neon en producción.

## Uso local

1. Ejecutar `npm ci`.
2. Si no existe `.env.local`, generar la contraseña con `echo "ADMIN_PASSWORD=$(openssl rand -hex 20)" > .env.local`. Agregar `DEMO=true` antes del primer inicio para incluir jugadores y un turno de ejemplo.
3. Configurar `BETTER_AUTH_URL=http://localhost:3000` y una clave aleatoria `BETTER_AUTH_SECRET` en `.env.local` (generar con `openssl rand -hex 32`). Ejecutar `node --env-file=.env.local scripts/auth-migrate.mjs` antes del primer inicio. Ejecutar `npm run dev` y abrir http://localhost:3000.
4. Iniciar sesión como `admin` con la contraseña configurada. El menú Administrador permite quitar los ejemplos. El botón Nuevo turno publica el turno en la página. Compartir permite copiar el enlace o abrir WhatsApp para enviar el anuncio.

Los horarios son de Argentina. Elegir Hoy, Mañana o una fecha manual. Cada cancha admite dos parejas y el turno puede incluir una pareja adicional. Con el cupo completo el administrador puede sortear las parejas, repetir el sorteo o deshacerlo para cambiar la lista. El ranking individual se actualiza al guardar los resultados del turno. Los descansos y cruces sin resultado no cuentan.

Un invitado conserva acceso por 30 días en su navegador y puede registrarse desde su perfil. Para recuperar un perfil sin cuenta o vincular uno creado manualmente, el administrador abre Jugadores, selecciona el perfil y pulsa Generar enlace de invitación y luego Compartir por WhatsApp. Enviar únicamente al jugador en un chat privado. El enlace permite elegir usuario y contraseña. Vence a las 24 horas o al generar otra invitación y solo se consume cuando el registro se completa. También se puede usar el código desde Reclamar este perfil. No hay recuperación por correo.

## Inscripción y armado de parejas

Los jugadores con cuenta pueden inscribirse individualmente o elegir a otro jugador registrado disponible. La solicitud reserva ambos lugares de inmediato. Si el compañero ya estaba anotado, solo se ocupa un lugar adicional. Los invitados se inscriben individualmente.

El administrador debe resolver las solicitudes antes de confirmar las parejas. Al rechazar una solicitud se libera únicamente el lugar reservado para el compañero. Si el solicitante se retira antes de la aprobación, también se cancela esa reserva. Al separar una pareja confirmada se conservan ambas inscripciones.

Con **Armar pareja** se pueden unir dos jugadores disponibles. Con el cupo completo se puede sortear a todos, sortear los restantes o confirmar el armado manual. Al repetir un sorteo se mantienen las parejas confirmadas. Para cambiar esas parejas, deshacer el sorteo o editar el armado y seleccionar **Separar pareja**.

## Dinámicas

El administrador puede cambiar la dinámica antes de registrar resultados, sin alterar el sorteo inicial.

Al terminar, el administrador abre Cargar resultados, revisa el cambio de Elo y las insignias en la vista previa y pulsa Guardar resultados. El resumen aparece al guardar y al abrir el turno desde Historial. Incluye partidos jugados, victorias por pareja (por jugador con parejas cambiantes), variaciones de Elo, ascensos e insignias agrupadas por nivel y destinatario. Se puede compartir por WhatsApp. Corregir resultados reemplaza la carga y recalcula los turnos posteriores.

- **El ganador se queda** es el formato predeterminado. Cargar el total de victorias por pareja. Con rotación se compara la posición de cada pareja frente a las demás y se premia la diferencia de victorias. El cero cuenta como participación. No se estiman derrotas y se oculta el porcentaje si el historial está incompleto. Sin espera, las revanchas se calculan contra la otra pareja de la cancha. Los turnos anteriores conservan los cruces registrados mientras coincidan con los totales.
- **Rondas fijas** conserva el formato anterior. Con una pareja adicional se enfrentan todas contra todas y cada pareja descansa una ronda. Sin pareja adicional hay un partido por cancha.
- **Parejas cambiantes** toma los grupos de cuatro de las rondas fijas y propone las tres combinaciones de compañeros de cada grupo. La preferencia de lado se usa en el sorteo inicial. Dejar sin resultado los partidos que no se jugaron.

## Ranking e insignias

Cada jugador parte de 800 Elo (Séptima III). El historial confirmado se procesa por fecha y hora del turno. Las categorías van de Octava a Primera con tres divisiones por categoría. El ranking suma al Elo dos puntos por semana jugada, incluyendo la semana actual y las cuatro anteriores, de lunes a domingo en Argentina. Este beneficio no cambia la categoría ni el cálculo de fuerza. Los empates en puntos comparten puesto.

Para cruces conocidos se usa la media de Elo de cada pareja al inicio del turno y un factor de 32 por partido. Con rotación y solo totales se promedia el resultado de comparar cada pareja con las demás (1, 0,5 o 0 según sus victorias), descontando la expectativa de Elo y sumando dos puntos por victoria de diferencia con un máximo de ocho de diferencia por comparación. Si algún cambio supera 40 puntos en valor absoluto, todos los cambios del turno se reducen proporcionalmente antes de redondear.

Las insignias se entregan al cierre y no afectan el puntaje. Los líderes empatados comparten el premio. Las copas repetibles son de bronce, plata, oro, platino o diamante al alcanzar 1, 3, 5, 8 o 10 premios. Leyenda se entrega una sola vez en diamante por las 100 victorias. Desde su perfil cada jugador puede destacar hasta tres en el ranking.

Los perfiles públicos tienen una URL estable en `/jugador/[id]`. Se puede copiar o compartir por WhatsApp desde el perfil. Este enlace solo muestra datos públicos. El enlace privado de invitación se genera por separado desde Administrar perfil.

## Cierre y sorteos

La duración predeterminada es de 90 minutos, incluso para los turnos anteriores. Se puede ajustar entre 15 y 720 minutos antes del cierre. Al llegar la hora de fin en Argentina, el turno pasa al Historial y el enlace compartido muestra el cierre. El mensaje de WhatsApp ya enviado conserva su texto original. La carga y la corrección de resultados siguen disponibles para turnos sorteados.

Cada sorteo nuevo guarda las parejas y la hora del servidor en el historial público del turno. Anular un sorteo permite cambiar la lista sin eliminar las parejas anteriores. Los turnos cancelados quedan en el Historial. Si un turno tenía parejas antes de incorporar el registro, se muestran como primer sorteo sin hora conocida.

## Acceso

Better Auth administra las credenciales de las cuentas y las sesiones de 30 días. Los invitados mantienen su sesión independiente. Al ingresar por primera vez con una contraseña anterior, se verifica el hash existente, se crea la identidad en Better Auth y se retira el hash anterior. Se conservan los identificadores de jugador. El acceso por usuario usa una dirección interna bajo `accounts.padel.invalid` que no recibe correo.

En el perfil, seleccionar Agregar llave de acceso desde un dispositivo compatible. El administrador también puede registrar una llave desde Administración. Usar siempre la misma URL de producción para las llaves.

Para habilitar Google, configurar `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET` de una aplicación web de Google Cloud y registrar como URL de redirección el origen de `BETTER_AUTH_URL` seguido de `/api/auth/callback/google`. Volver a desplegar después de cambiar las variables. Si ya existe una cuenta, iniciar sesión con usuario y contraseña y seleccionar Vincular Google en el perfil. Para reclamar un perfil sin cuenta, utilizar la invitación privada del administrador. No se vinculan perfiles automáticamente por nombre.

## Publicación

El proyecto de Vercel `punto-de-oro-padel` usa `ADMIN_PASSWORD`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` y `DATABASE_URL` (conexión agrupada de Neon) en producción. Los cambios enviados a `main` en GitHub se despliegan automáticamente en [producción](https://punto-de-oro-padel-eight.vercel.app). Evitar copiar credenciales de producción al entorno local. Sin `DATABASE_URL`, el desarrollo local usa SQLite. Los nombres, turnos y resultados son visibles para cualquiera con acceso al sitio.

Ejecutar `node scripts/auth-migrate.mjs` con las variables del entorno de destino para crear las tablas de Better Auth antes de publicar. El esquema PostgreSQL `padel` separa jugadores, turnos, inscripciones y sesiones. Cada cambio se valida y guarda en una transacción. Las escrituras toman un bloqueo por grupo antes de consultar el cupo. El sorteo, sus versiones y los partidos se guardan en los detalles del turno.

Para una instalación nueva, crear el esquema `padel` y ejecutar `db/schema.sql` con `search_path` definido en ese esquema. Para una migración inicial desde el antiguo Blob privado, ejecutar en su lugar `node scripts/migrate.mjs --from-blob` con `DATABASE_URL` y `BLOB_READ_WRITE_TOKEN`. El importador exige que el esquema no exista y verifica todos los datos antes de confirmar. El servicio publicado solo utiliza PostgreSQL.

## Pruebas

Ejecutar `npm test` para las reglas del sorteo y las estadísticas. Después de compilar, ejecutar `npm run test:e2e` con Google Chrome instalado y el puerto 3134 disponible. La prueba usa una base temporal independiente.

Para validar PostgreSQL con una base de pruebas, definir DATABASE_URL y ejecutar `node scripts/check-neon.mjs` después de compilar. Crea un esquema temporal, prueba inscripciones concurrentes y elimina ese esquema al terminar.
