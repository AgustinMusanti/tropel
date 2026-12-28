# Balance

Generado con `npm run simular -- 2000 --doc`. No editar a mano, salvo "Pendientes", que se conserva.

2000 partidas por cantidad de jugadores, todas entre bots de nivel "picante" con un estilo al azar cada uno, que solo ven lo que vería una persona en su lugar. Opciones de fábrica: sin tácticas ni comandante, con condiciones del terreno, con catapultas y castillos, con pactos desde cuatro jugadores. Semillas fijas: el resultado se puede repetir.

Compensación por jugar después: 5 (2 jug.), 3 (3 jug.), 2 (4 jug.), 2 (5 jug.), 1 (6 jug.) tropas por puesto. "Gana cuando toca" es la proporción de partidas ganadas *por cumplir ese objetivo* entre las partidas en las que alguien lo tuvo.

## 2 jugadores

- Partidas: 2000. Sin terminar en 80 rondas: 0.
- Rondas: mediana 8, promedio 9.4, 80 % entre 5 y 14. Terminan en la ronda 2 o antes: 0.1 %; en la primera: 0.05 % (meta < 0,5 %): cumple. Meta 8 a 14: cumple.
- Victorias por puesto: 48.4 % / 51.6 %. Ventaja del primero: -1.7 puntos (meta < 5): cumple.
- Cómo se gana: objetivo 82.0 %, ultimo_en_pie 14.0 %, dominio 4.0 %.
- Por partida: 3.5 catapultas, 16.7 disparos (0.2 a castillos), 1.6 castillos; cambian de manos 1.0 catapultas y caen 0.6 castillos. Hay catapultas en 97 % de las partidas y castillos en 62 % (meta > 50 %): cumple. Quien gana construyó algo en 94 %.
- Estilos: ninguno gana más de un 19 % por encima o por debajo de lo parejo (meta < 30 %): cumple.

| Estilo | Gana, contra lo parejo | Asaltos por turno | Tropas del país atacado | Conquistas a neutrales | Catapultas | Castillos |
|---|---|---|---|---|---|---|
| Agresivo | 1.15 | 6.1 | 1.6 | 8 % | 2.13 | 0.22 |
| Defensivo | 0.97 | 5.3 | 1.7 | 10 % | 1.27 | 1.52 |
| Oportunista | 1.08 | 5.5 | 1.6 | 10 % | 1.90 | 0.69 |
| Diplomático | 0.81 | 5.6 | 2.0 | 20 % | 1.69 | 0.76 |

Objetivos: promedio 41.1 %, máximo 1.35 veces el promedio (meta < 2): cumple.

| Objetivo | Condición | Gana cuando toca | vs. promedio |
|---|---|---|---|
| Mesa mediterránea | Tener 12 países entre Europa y África y tener 26 países en total. | 55.4 % | 1.35 |
| De Alaska a Ushuaia | Completar América del Norte y América del Sur y tener 26 países en total. | 46.1 % | 1.12 |
| Tango y safari | Completar América del Sur y África y tener 26 países en total. | 45.6 % | 1.11 |
| Vuelta al Pacífico | Completar América del Sur y Oceanía y tener 26 países en total. | 45.5 % | 1.11 |
| La ruta de la seda | Completar Asia y tener 25 países en total. | 44.8 % | 1.09 |
| Gira europea | Completar Europa y tener 26 países en total. | 43.6 % | 1.06 |
| Las dos orillas | Tener 10 países entre América del Norte y África y tener 25 países en total. | 39.5 % | 0.96 |
| Pasaporte completo | Tener al menos 2 países en cada uno de los 6 continentes y tener 25 países en total. | 36.8 % | 0.90 |
| Nadie desprevenido | Tener 25 países con 2 tropas o más cada uno. | 36.0 % | 0.88 |
| Pocos pero firmes | Tener 8 países con 4 tropas o más cada uno. | 35.9 % | 0.87 |
| Muelle propio | Tener 19 países de los que salga una ruta marítima. | 34.0 % | 0.83 |
| Capitán de puerto | Controlar las dos puntas de 13 rutas marítimas. | 29.7 % | 0.72 |

## 3 jugadores

- Partidas: 2000. Sin terminar en 80 rondas: 0.
- Rondas: mediana 7, promedio 8.0, 80 % entre 4 y 13. Terminan en la ronda 2 o antes: 2.6 %; en la primera: 0.35 % (meta < 0,5 %): cumple.
- Victorias por puesto: 32.6 % / 34.3 % / 33.2 %. Ventaja del primero: -0.8 puntos (meta < 5): cumple.
- Cómo se gana: objetivo 86.2 %, dominio 13.9 %.
- Por partida: 3.2 catapultas, 13.2 disparos (0.3 a castillos), 1.9 castillos; cambian de manos 1.9 catapultas y caen 0.7 castillos. Hay catapultas en 85 % de las partidas y castillos en 63 % (meta > 50 %): cumple. Quien gana construyó algo en 76 %.
- Estilos: ninguno gana más de un 10 % por encima o por debajo de lo parejo (meta < 30 %): cumple.

| Estilo | Gana, contra lo parejo | Asaltos por turno | Tropas del país atacado | Conquistas a neutrales | Catapultas | Castillos |
|---|---|---|---|---|---|---|
| Agresivo | 1.10 | 5.7 | 1.4 | 3 % | 1.56 | 0.13 |
| Defensivo | 0.94 | 4.9 | 1.5 | 3 % | 0.58 | 1.31 |
| Oportunista | 1.03 | 5.2 | 1.4 | 3 % | 1.18 | 0.50 |
| Diplomático | 0.93 | 5.1 | 1.7 | 8 % | 0.98 | 0.58 |

Objetivos: promedio 28.8 %, máximo 1.40 veces el promedio (meta < 2): cumple.

| Objetivo | Condición | Gana cuando toca | vs. promedio |
|---|---|---|---|
| Vuelta al Pacífico | Completar América del Sur y Oceanía y tener 20 países en total. | 40.2 % | 1.40 |
| Mesa mediterránea | Tener 11 países entre Europa y África y tener 20 países en total. | 38.8 % | 1.35 |
| Tango y safari | Completar América del Sur y África y tener 19 países en total. | 32.7 % | 1.14 |
| Nadie desprevenido | Tener 17 países con 2 tropas o más cada uno. | 32.4 % | 1.13 |
| De Alaska a Ushuaia | Completar América del Norte y América del Sur y tener 19 países en total. | 30.9 % | 1.07 |
| Gira europea | Completar Europa y tener 19 países en total. | 29.6 % | 1.03 |
| Pocos pero firmes | Tener 11 países con 4 tropas o más cada uno. | 29.3 % | 1.02 |
| La ruta de la seda | Completar Asia y tener 18 países en total. | 29.3 % | 1.02 |
| Las dos orillas | Tener 9 países entre América del Norte y África y tener 18 países en total. | 27.1 % | 0.94 |
| Muelle propio | Tener 17 países de los que salga una ruta marítima. | 21.0 % | 0.73 |
| Capitán de puerto | Controlar las dos puntas de 12 rutas marítimas. | 17.8 % | 0.62 |
| Pasaporte completo | Tener al menos 2 países en cada uno de los 6 continentes y tener 16 países en total. | 16.3 % | 0.57 |

## 4 jugadores

- Partidas: 2000. Sin terminar en 80 rondas: 0.
- Rondas: mediana 8, promedio 8.3, 80 % entre 4 y 13. Terminan en la ronda 2 o antes: 1.1 %; en la primera: 0.10 % (meta < 0,5 %): cumple.
- Victorias por puesto: 24.9 % / 28.0 % / 24.6 % / 22.6 %. Ventaja del primero: -0.1 puntos (meta < 5): cumple.
- Cómo se gana: objetivo 82.3 %, dominio 17.7 %.
- Por partida: 3.4 catapultas, 14.0 disparos (0.4 a castillos), 2.5 castillos; cambian de manos 3.3 catapultas y caen 0.9 castillos. Hay catapultas en 87 % de las partidas y castillos en 72 % (meta > 50 %): cumple. Quien gana construyó algo en 73 %.
- Pactos por partida: 2.5 firmados y 0.3 rotos. Hay alguno en 90 % de las partidas (meta > 50 %): cumple.
- Estilos: ninguno gana más de un 19 % por encima o por debajo de lo parejo (meta < 30 %): cumple.

| Estilo | Gana, contra lo parejo | Asaltos por turno | Tropas del país atacado | Conquistas a neutrales | Catapultas | Castillos | Propone pactos | Acepta | Rompe |
|---|---|---|---|---|---|---|---|---|---|
| Agresivo | 0.81 | 5.6 | 1.4 | 2 % | 1.27 | 0.16 | 0.27 | 15 % | 0.01 |
| Defensivo | 1.00 | 4.9 | 1.5 | 2 % | 0.39 | 1.24 | 1.15 | 72 % | 0.03 |
| Oportunista | 1.04 | 5.3 | 1.4 | 2 % | 0.91 | 0.56 | 1.15 | 67 % | 0.20 |
| Diplomático | 1.16 | 5.0 | 1.6 | 7 % | 0.78 | 0.54 | 2.66 | 92 % | 0.06 |

Objetivos: promedio 20.6 %, máximo 1.65 veces el promedio (meta < 2): cumple.

| Objetivo | Condición | Gana cuando toca | vs. promedio |
|---|---|---|---|
| Vuelta al Pacífico | Completar América del Sur y Oceanía y tener 18 países en total. | 34.0 % | 1.65 |
| Mesa mediterránea | Tener 10 países entre Europa y África y tener 18 países en total. | 27.8 % | 1.35 |
| Gira europea | Completar Europa y tener 17 países en total. | 26.5 % | 1.29 |
| Las dos orillas | Tener 8 países entre América del Norte y África y tener 16 países en total. | 25.8 % | 1.25 |
| Pocos pero firmes | Tener 11 países con 4 tropas o más cada uno. | 22.5 % | 1.09 |
| La ruta de la seda | Completar Asia y tener 17 países en total. | 21.1 % | 1.02 |
| De Alaska a Ushuaia | Completar América del Norte y América del Sur y tener 17 países en total. | 20.4 % | 0.99 |
| Tango y safari | Completar América del Sur y África y tener 17 países en total. | 16.7 % | 0.81 |
| Capitán de puerto | Controlar las dos puntas de 11 rutas marítimas. | 16.3 % | 0.79 |
| Nadie desprevenido | Tener 16 países con 2 tropas o más cada uno. | 15.2 % | 0.74 |
| Muelle propio | Tener 16 países de los que salga una ruta marítima. | 10.9 % | 0.53 |
| Pasaporte completo | Tener al menos 1 país en cada uno de los 6 continentes y tener 15 países en total. | 9.7 % | 0.47 |

## 5 jugadores

- Partidas: 2000. Sin terminar en 80 rondas: 0.
- Rondas: mediana 8, promedio 8.4, 80 % entre 5 y 13. Terminan en la ronda 2 o antes: 0.9 %; en la primera: 0.20 % (meta < 0,5 %): cumple.
- Victorias por puesto: 18.6 % / 20.3 % / 21.1 % / 19.4 % / 20.5 %. Ventaja del primero: -1.4 puntos (meta < 5): cumple.
- Cómo se gana: objetivo 83.9 %, dominio 16.2 %.
- Por partida: 4.3 catapultas, 16.9 disparos (0.4 a castillos), 2.8 castillos; cambian de manos 4.0 catapultas y caen 1.0 castillos. Hay catapultas en 93 % de las partidas y castillos en 78 % (meta > 50 %): cumple. Quien gana construyó algo en 77 %.
- Pactos por partida: 3.0 firmados y 0.3 rotos. Hay alguno en 94 % de las partidas (meta > 50 %): cumple.
- Estilos: ninguno gana más de un 16 % por encima o por debajo de lo parejo (meta < 30 %): cumple.

| Estilo | Gana, contra lo parejo | Asaltos por turno | Tropas del país atacado | Conquistas a neutrales | Catapultas | Castillos | Propone pactos | Acepta | Rompe |
|---|---|---|---|---|---|---|---|---|---|
| Agresivo | 0.84 | 5.4 | 1.5 | 2 % | 1.18 | 0.10 | 0.21 | 15 % | 0.00 |
| Defensivo | 1.00 | 4.8 | 1.6 | 4 % | 0.47 | 1.13 | 1.05 | 71 % | 0.02 |
| Oportunista | 1.13 | 5.0 | 1.5 | 3 % | 0.98 | 0.49 | 1.05 | 66 % | 0.18 |
| Diplomático | 1.02 | 4.8 | 1.7 | 8 % | 0.80 | 0.51 | 2.53 | 92 % | 0.04 |

Objetivos: promedio 16.8 %, máximo 1.45 veces el promedio (meta < 2): cumple.

| Objetivo | Condición | Gana cuando toca | vs. promedio |
|---|---|---|---|
| Vuelta al Pacífico | Completar América del Sur y Oceanía y tener 16 países en total. | 24.4 % | 1.45 |
| Pocos pero firmes | Tener 9 países con 4 tropas o más cada uno. | 21.6 % | 1.29 |
| Mesa mediterránea | Tener 10 países entre Europa y África y tener 15 países en total. | 21.0 % | 1.25 |
| Gira europea | Completar Europa y tener 15 países en total. | 20.0 % | 1.20 |
| Muelle propio | Tener 14 países de los que salga una ruta marítima. | 18.6 % | 1.11 |
| Las dos orillas | Tener 7 países entre América del Norte y África y tener 16 países en total. | 16.9 % | 1.01 |
| De Alaska a Ushuaia | Completar América del Norte y América del Sur y tener 14 países en total. | 15.7 % | 0.93 |
| Nadie desprevenido | Tener 14 países con 2 tropas o más cada uno. | 15.5 % | 0.92 |
| La ruta de la seda | Completar Asia y tener 15 países en total. | 15.2 % | 0.90 |
| Capitán de puerto | Controlar las dos puntas de 10 rutas marítimas. | 14.7 % | 0.88 |
| Tango y safari | Completar América del Sur y África y tener 14 países en total. | 12.2 % | 0.73 |
| Pasaporte completo | Tener al menos 1 país en cada uno de los 6 continentes y tener 12 países en total. | 5.6 % | 0.33 |

## 6 jugadores

- Partidas: 2000. Sin terminar en 80 rondas: 0.
- Rondas: mediana 8, promedio 8.6, 80 % entre 5 y 12. Terminan en la ronda 2 o antes: 0.3 %; en la primera: 0.20 % (meta < 0,5 %): cumple.
- Victorias por puesto: 14.5 % / 18.1 % / 17.3 % / 17.4 % / 17.0 % / 15.6 %. Ventaja del primero: -2.2 puntos (meta < 5): cumple.
- Cómo se gana: objetivo 80.5 %, dominio 19.6 %.
- Por partida: 4.7 catapultas, 18.6 disparos (0.5 a castillos), 3.2 castillos; cambian de manos 4.9 catapultas y caen 1.2 castillos. Hay catapultas en 96 % de las partidas y castillos en 82 % (meta > 50 %): cumple. Quien gana construyó algo en 81 %.
- Pactos por partida: 3.4 firmados y 0.3 rotos. Hay alguno en 96 % de las partidas (meta > 50 %): cumple.
- Estilos: ninguno gana más de un 16 % por encima o por debajo de lo parejo (meta < 30 %): cumple.

| Estilo | Gana, contra lo parejo | Asaltos por turno | Tropas del país atacado | Conquistas a neutrales | Catapultas | Castillos | Propone pactos | Acepta | Rompe |
|---|---|---|---|---|---|---|---|---|---|
| Agresivo | 0.86 | 5.3 | 1.5 | 2 % | 1.10 | 0.09 | 0.19 | 15 % | 0.00 |
| Defensivo | 0.97 | 4.7 | 1.6 | 3 % | 0.41 | 1.07 | 0.98 | 70 % | 0.02 |
| Oportunista | 1.16 | 4.9 | 1.5 | 3 % | 0.89 | 0.46 | 0.98 | 67 % | 0.17 |
| Diplomático | 1.02 | 4.6 | 1.7 | 8 % | 0.73 | 0.49 | 2.38 | 91 % | 0.03 |

Objetivos: promedio 13.4 %, máximo 1.63 veces el promedio (meta < 2): cumple.

| Objetivo | Condición | Gana cuando toca | vs. promedio |
|---|---|---|---|
| Mesa mediterránea | Tener 9 países entre Europa y África y tener 15 países en total. | 21.8 % | 1.63 |
| Gira europea | Completar Europa y tener 14 países en total. | 16.7 % | 1.25 |
| Vuelta al Pacífico | Completar América del Sur y Oceanía y tener 15 países en total. | 16.6 % | 1.24 |
| Las dos orillas | Tener 7 países entre América del Norte y África y tener 15 países en total. | 15.9 % | 1.19 |
| Nadie desprevenido | Tener 13 países con 2 tropas o más cada uno. | 15.1 % | 1.13 |
| La ruta de la seda | Completar Asia y tener 13 países en total. | 15.0 % | 1.12 |
| Pocos pero firmes | Tener 10 países con 4 tropas o más cada uno. | 12.7 % | 0.95 |
| Capitán de puerto | Controlar las dos puntas de 9 rutas marítimas. | 12.2 % | 0.91 |
| Muelle propio | Tener 14 países de los que salga una ruta marítima. | 11.6 % | 0.87 |
| De Alaska a Ushuaia | Completar América del Norte y América del Sur y tener 14 países en total. | 10.4 % | 0.78 |
| Tango y safari | Completar América del Sur y África y tener 13 países en total. | 8.4 % | 0.63 |
| Pasaporte completo | Tener al menos 1 país en cada uno de los 6 continentes y tener 10 países en total. | 4.0 % | 0.30 |

## 2 contra 2 (Dominio conjunto: 30)

- Partidas: 2000. Sin terminar en 80 rondas: 0.
- Rondas: mediana 7, promedio 7.9, 80 % entre 5 y 12. Terminan en la ronda 2 o antes: 0.2 %; en la primera: 0.05 % (meta < 0,5 %): cumple.
- Victorias por puesto: 25.5 % / 27.9 % / 22.8 % / 23.8 %. Ventaja del equipo que empieza: -1.7 puntos (meta < 5): cumple.
- Cómo se gana: dominio 100.0 %.
- Por partida: 4.2 catapultas, 16.3 disparos (0.5 a castillos), 2.6 castillos; cambian de manos 4.0 catapultas y caen 1.1 castillos. Hay catapultas en 96 % de las partidas y castillos en 77 % (meta > 50 %): cumple. Quien gana construyó algo en 78 %.
- Entre compañeros, por partida: 1.7 pases de tropas y 8.4 cartas. Hay pases en 68 % de las partidas y cartas en 100 % (meta > 50 %): cumple.
- Estilos: ninguno gana más de un 13 % por encima o por debajo de lo parejo (meta < 30 %): cumple.

| Estilo | Gana, contra lo parejo | Asaltos por turno | Tropas del país atacado | Conquistas a neutrales | Catapultas | Castillos | Regalos al compañero |
|---|---|---|---|---|---|---|---|
| Agresivo | 1.07 | 5.9 | 1.5 | 3 % | 1.58 | 0.19 | 2.39 |
| Defensivo | 0.98 | 5.2 | 1.5 | 3 % | 0.54 | 1.30 | 2.48 |
| Oportunista | 1.08 | 5.5 | 1.4 | 3 % | 1.13 | 0.62 | 2.37 |
| Diplomático | 0.87 | 5.5 | 1.7 | 8 % | 0.90 | 0.55 | 2.90 |

## Pendientes

Del cierre: 200 partidas de 2 jugadores, 200 de 4 y 200 de 2 contra 2, con todo encendido (también tácticas y comandante). Nada grave: terminan todas, ninguna en la primera ronda, y ningún lado pasa del 60 %. No se tocó `config.ts`.

- De a cuatro, el agresivo gana 0,64 veces lo parejo y el diplomático 1,33. Con 200 partidas hay mucho azar; con las 2000 de arriba, sin tácticas ni comandante, ningún estilo se aparta más de 19 %. Falta repetirlo con más partidas y todo encendido.
- Casi no se dispara contra castillos: 0,1 a 0,3 veces por partida.
- De a dos, con todo encendido, hay castillos en el 52 % de las partidas: apenas sobre la meta de 50 %.
- El oportunista se distingue poco cuando no hay pactos.
