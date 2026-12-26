# VENDAVAL: juego de conquista por turnos (carpeta del proyecto: `TEG`)

Sos el desarrollador principal y director de arte de este proyecto. Construí de punta a punta un juego web de estrategia por turnos, para compu y celular, pensado para que dos hermanos se diviertan y ampliable a 6 jugadores. Hablame en español rioplatense; toda la interfaz va en ese registro.

## 0. Reglas de trabajo

1. Trabajá en la carpeta actual (`TEG`). Si no hay repo git, inicializalo. Un commit por hito, como mínimo.
2. Instalá vos todas las dependencias. Verificá primero `node -v` (hace falta la LTS vigente). Si falta algo que no podés instalar, frená y decime el comando exacto.
3. Creá un `CLAUDE.md` corto con: comandos, arquitectura, decisiones tomadas y hito actual. Actualizalo al cerrar cada hito, para poder retomar en otra sesión.
4. Avanzá por hitos (sección 10). Al cerrar cada uno: tests en verde, juego abierto y probado en el navegador, commit, y un resumen de hasta 5 líneas. Seguí sin pedir permiso, **salvo en los dos puntos de control marcados con ✋**.
5. Ante una duda menor, elegí lo más simple, anotalo en `CLAUDE.md` y seguí.
6. No agregues funciones fuera de este documento. Las ideas extra van a `IDEAS.md`.

**Originalidad.** Es un juego propio, del género de conquista de territorios con dados. Nombre, mundo, mapa, cartas, objetivos, textos, arte y sonido son originales. No copies tableros, nombres, tarjetas, textos ni estética de juegos comerciales, y no uses un mapa del mundo real.

## 1. Concepto

Un archipiélago ficticio azotado por el viento. Hasta seis casas se disputan 36 territorios. **El viento cambia cada ronda y abre o cierra las rutas marítimas**, así que el mapa nunca es exactamente el mismo.

Las tres fuentes de variedad son viento, cartas de doble uso y comandante. No sumes más sistemas.

- Duración objetivo con 2 jugadores: 30 a 45 minutos.
- Debe entenderse jugando, sin leer un manual.

## 2. Mapa

36 territorios en 6 regiones:

| Región | Bono | Territorios |
|---|---|---|
| Cardal | 2 | Punta Mora, Salitral, Los Hornos, Caleta Honda |
| Bruma | 3 | Velo Alto, Turbera, Ciénaga Gris, Sauceda, Puerto Niebla |
| Ferral | 4 | Yunque, Escoria, Cobriza, Tres Fraguas, Minas Viejas, Paso Chispa |
| Marejada | 4 | Rompiente, Isla Ronca, Las Boyas, Bajo Sereno, Cabo Terco, Dos Mareas |
| Vidrial | 5 | Espejada, Cuarzal, Duna Blanca, Filo Claro, Pozo Azul, Arenal Mayor, Reflejo |
| Corona | 6 | Atalaya, Pico Manso, Nido Alto, Quebrada Sur, La Cornisa, Umbral, Roca Madre, Balcón |

Cómo generarlo:

- Escribí un script determinístico (semilla fija) que use **Voronoi con relajación y bordes con ruido**. Dos territorios vecinos deben compartir exactamente el mismo borde, sin huecos ni superposiciones.
- Dibujá las regiones como islas o masas de tierra separadas por mar. Ferral y Corona comparten masa continental.
- Salida: un archivo de datos con `id`, nombre, región, path SVG, punto para la ficha, vecinos terrestres y rutas marítimas.
- Las adyacencias terrestres se derivan de la geometría. Las rutas marítimas (10 a 14) se definen a mano, cada una con su eje: `NS` o `EO`.
- Tests: grafo conexo; adyacencia simétrica; cada región con al menos 2 accesos; con solo rutas `NS` o solo `EO` abiertas, ninguna región queda aislada.
- Cada territorio debe poder tocarse en una pantalla de 375 px de ancho, con zoom y desplazamiento. Área táctil mínima: 44 px.

## 3. Reglas

Todos los números van en un único `config.ts`, porque los vas a balancear con simulaciones.

### Preparación
| Jugadores | Territorios por jugador | Neutrales | Tropas extra a ubicar |
|---|---|---|---|
| 2 | 12 | 12 | 14 |
| 3 | 12 | 0 | 12 |
| 4 | 9 | 0 | 10 |
| 5 | 7 | 1 | 9 |
| 6 | 6 | 0 | 8 |

- Reparto al azar, con 1 tropa por territorio. Evitá repartos que entreguen una región completa.
- Los neutrales ("Clanes Libres") tienen 2 tropas por territorio. Defienden y nunca atacan.
- Orden al azar. Cada jugador después del primero recibe 1 tropa extra más que el anterior.
- Ubicación inicial simultánea en modo online; por turnos en un mismo dispositivo. Botón "Repartir por mí".

### Turno
1. **Refuerzos.** `max(3, piso(territorios / 2))` + bonos por región completa + canje opcional de cartas. Se ubican en cualquier territorio propio.
2. **Ataque.** Cuantos quieras, desde territorios con 2 o más tropas hacia un vecino terrestre o por una ruta marítima abierta.
3. **Reagrupar.** Un movimiento entre dos territorios propios conectados por una cadena propia. Siempre queda al menos 1 tropa.
4. **Cierre.** Si conquistaste al menos un territorio, robás 1 carta. Máximo 5 en mano; si te pasás, descartás o canjeás.

### Combate
- El atacante tira hasta 3 dados (tropas menos 1); el defensor, hasta 2.
- Se comparan de mayor a menor. El empate es del defensor. Cada comparación perdida cuesta 1 tropa.
- Al conquistar, movés entre 1 y todas las tropas disponibles menos 1.
- Opción de partida "Defensa férrea": el defensor tira hasta 3.
- Dos formas de atacar: **un asalto** o **a fondo** (hasta conquistar o hasta quedar con N tropas, elegido por el jugador). Mostrá la probabilidad de conquista antes de confirmar, calculada de forma exacta.

### Viento
Uno por ronda, para todos. **Siempre se ve el pronóstico de la ronda siguiente**, así se puede planificar.

| Viento | Efecto |
|---|---|
| Calma | Todas las rutas abiertas |
| Sudestada | Solo rutas `NS` |
| Pampero | Solo rutas `EO` |
| Viento de popa | Todas abiertas; +1 al dado más alto del atacante si ataca por mar |
| Vendaval | Todas las rutas cerradas |

Pesos iniciales: 3 / 3 / 3 / 2 / 1. Nunca dos Vendavales seguidos.

### Cartas de doble uso
Mazo de 40: 8 tácticas × 5 copias. Cada carta lleva además un símbolo: 13 Faro, 13 Ancla, 13 Brújula y 1 comodín.

- **Canje** de 3 cartas en Refuerzos: iguales 6 tropas, distintas 8, más 2 por cada canje ya hecho en la partida (tope 20).
- **Táctica**: máximo una por turno, y la carta se descarta.

| Táctica | Efecto |
|---|---|
| Niebla | Un territorio propio no puede ser atacado hasta tu próximo turno |
| Paso secreto | Una ruta marítima cerrada queda abierta para vos este turno |
| Leva | +3 tropas en un territorio propio |
| Doble marcha | Un reagrupamiento adicional este turno |
| Sabotaje | Un territorio enemigo vecino pierde 2 tropas (mínimo queda 1) |
| Espía | Ves la mano de un rival |
| Moral alta | En tu próximo combate de este turno ganás los empates |
| Muralla | Un territorio propio gana 1 dado de defensa hasta tu próximo turno |

Ninguna táctica se juega en el turno ajeno: el juego nunca se frena esperando una reacción.

### Comandante
- Cada jugador tiene uno, ubicado en un territorio propio. Se mueve con sus tropas.
- Atacando con él: una vez por turno, después de ver los dados, podés volver a tirar tu dado más bajo.
- Defendiendo: +1 automático al dado más alto en el primer asalto de cada combate.
- Si cae su territorio, vuelve al inicio de tu segundo turno siguiente.

### Victoria
Se verifica al final del turno propio. Gana quien cumpla cualquiera de los dos:

- **Dominio** (público): 24 territorios con 2 jugadores, 20 con 3, 18 con 4, 16 con 5 o 6.
- **Objetivo secreto**: uno por jugador, al azar. Escribí 12 originales de dificultad pareja: combinaciones de regiones, cantidad de territorios con un mínimo de tropas, controlar ambos extremos de N rutas marítimas, etc. Con 2 jugadores, ninguno depende de eliminar rivales.

Quien elimina a un jugador se queda con sus cartas, hasta el máximo. Opción "Partida corta": 10 rondas, y gana quien tenga más puntos (territorios + bonos de región).

### Balance
Hacé un simulador por consola con bots y corré al menos 1.000 partidas por cantidad de jugadores. Metas:
- ventaja del primer jugador menor a 5 puntos porcentuales sobre lo esperado;
- ningún objetivo gana más del doble que el promedio;
- mediana de 8 a 14 rondas con 2 jugadores.

Ajustá `config.ts` hasta cumplirlas y dejá los resultados en `docs/balance.md`.

## 4. Modos

1. **Mismo dispositivo.** Pantalla de traspaso ("Pasale el dispositivo a Nico") que tapa cartas y objetivo antes de cada turno. Los secretos se ven solo manteniendo apretado.
2. **Online por sala.** Código de 4 letras, link y QR. Cada uno en su compu o celular. Reconexión automática sin perder el lugar; recargar la página no rompe nada.
3. **Bots** para completar lugares o practicar: Tranquilo y Picante.

La partida local se guarda sola y se puede continuar.

## 5. Stack y arquitectura

TypeScript estricto, monorepo con npm workspaces:

```
packages/engine   motor puro: sin DOM, sin red, sin Math.random ni Date
apps/web          React + Vite, Zustand, Motion; mapa en SVG, partículas en un canvas encima
apps/server       Node + Socket.IO; también sirve el build web
```

- El motor es una función `(estado, acción) → { estado, eventos }` con azar por semilla guardada en el estado. Los **eventos** (`dados_tirados`, `territorio_conquistado`, `viento_cambio`…) alimentan las animaciones; la interfaz nunca deduce qué pasó.
- Online, el servidor es la autoridad: valida acciones, tira los dados y envía a cada cliente **solo lo que puede ver**. Objetivos, manos, mazo y semilla ajenos no salen del servidor. Escribí un test que lo compruebe.
- Partidas en memoria con respaldo en SQLite, para sobrevivir a un reinicio.
- PWA instalable. El modo local funciona sin conexión.
- Vitest para el motor, Playwright para los flujos completos.

## 6. Dirección de arte

Usá la skill **Impeccable** (https://github.com/pbakaus/impeccable).

- Comprobá que `/impeccable` esté disponible. Si no, corré `npx impeccable install` en la raíz, a nivel proyecto y aceptando el hook de diseño, y pedime que reinicie Claude Code antes de seguir con la interfaz.
- Usala así: `init` al empezar (genera `PRODUCT.md`; respondé con este documento lo que puedas) → `shape` para la pantalla de juego → `document` cuando el estilo esté definido (genera `DESIGN.md`) → `animate` y `delight` en combate y conquista → `adapt` para celular → `critique`, `audit`, `harden` y `polish` al final.
- Corré `npx impeccable detect apps/web/src` al cerrar cada hito visual y resolvé lo que marque.

Punto de partida estético: **carta náutica viva**. Papel entintado, curvas de nivel, rosa de los vientos, tinta que se corre. El mar se mueve según el viento de la ronda. Debe sentirse como un objeto, no como un panel de administración.

- El mapa es protagonista: ocupa toda la pantalla y los controles flotan en los bordes. En celular, hoja inferior con la acción de la fase actual.
- Prohibido: degradado violeta, vidrio esmerilado, tarjetas dentro de tarjetas, emojis como iconos, fuentes por defecto, estética militar realista.
- Seis casas con color **y** emblema propio, distinguibles con daltonismo.
- Fuentes autoalojadas con licencia libre. Iconos y emblemas dibujados por vos en SVG.

## 7. Animación y sonido

Regla general: la animación cuenta algo que pasó. Si no informa ni emociona, no va.

| Momento | Qué se ve | Duración máx. |
|---|---|---|
| Elegir atacante | Objetivos válidos se encienden; el resto se atenúa | 200 ms |
| Asalto | Flecha de tinta, dados que ruedan y se enfrentan de a pares, bajas que saltan | 1,4 s |
| Ataque a fondo | Asaltos cada vez más rápidos; el último, a velocidad normal | 3 s |
| Conquista | El color inunda el territorio desde el punto de entrada, sacudida leve | 900 ms |
| Región completa | La costa se ilumina y aparece su emblema | 1,5 s |
| Cambio de viento | Ráfaga sobre el mapa; las rutas se abren o cierran a la vista | 1,8 s |
| Táctica | Un efecto propio y reconocible para cada una | 1 s |
| Cae un comandante | Cámara lenta breve y su estandarte cae | 1,2 s |
| Victoria | El mapa se tiñe, se revela el objetivo y se repasa la partida | libre |

- Un toque saltea cualquier animación. Velocidad ajustable: normal, rápida, instantánea.
- Respetá `prefers-reduced-motion`.
- El online no espera animaciones: se encolan y se ponen al día.
- 60 fps en un celular de gama media. Animá solo `transform` y `opacity`; partículas con tope.
- Sonido sintetizado con Web Audio, sin archivos de terceros: dados, golpe, conquista, viento ambiente según la ronda. Silencio a un toque. Vibración corta en celular.

## 8. Que sea divertido de a dos

- **Registro de partida** en una línea por hecho, con humor seco ("Agus perdió 6 tropas contra 1. Pasa.").
- **Reacciones rápidas** online: 6 gestos dibujados, sin chat.
- **Resumen final**: mejor racha, peor tirada, territorio más disputado y gráfico de dominio por ronda.
- **Historial entre jugadores**: victorias acumuladas y botón "Revancha".
- **Deshacer** disponible al ubicar tropas y en reagrupar, nunca después de tirar dados.

## 9. Ayuda dentro del juego

- Partida guiada de 3 minutos contra un bot, salteable.
- La fase actual y la próxima acción posible siempre visibles.
- Si una acción no se puede, decir por qué ("La ruta está cerrada por Pampero").
- Reglas consultables en una pantalla, sin salir de la partida.

## 10. Hitos

1. **Motor.** Reglas completas, bots, simulador, balance. Cobertura de reglas mayor al 90 %.
2. **Mapa y dirección visual.** Mapa generado y pantalla de juego estática en compu y celular. ✋ **Mostrame capturas de ambas y esperá mi aprobación.**
3. **Partida local jugable** de punta a punta entre 2, con guardado.
4. **Animación y sonido** según la sección 7. ✋ **Pedime que juegue una partida y esperá mis comentarios.**
5. **Online**: salas, QR, reconexión, reacciones.
6. **Cierre**: partida guiada, resumen final, PWA, auditoría visual y de rendimiento, `README.md` con cómo jugar en la misma red wifi y cómo publicarlo gratis o barato.

## 11. Listo significa

- `npm install && npm run dev` levanta todo, y la consola muestra la dirección para entrar desde el celular en la misma wifi.
- Playwright completa una partida local de 2 y una online con dos navegadores, incluida una reconexión a mitad de turno.
- Probaste a mano 375×667, 390×844, 768×1024 y 1440×900, en vertical y horizontal: nada cortado ni tapado.
- Una partida de 6 (con bots) corre fluida.
- Ningún secreto rival aparece en los mensajes de red.
- Sin errores en consola, sin errores de tipos, sin hallazgos pendientes de Impeccable sin justificar.

Empezá por el hito 1. Decime en 5 líneas cómo lo vas a encarar y arrancá.
