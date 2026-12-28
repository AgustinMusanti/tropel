# Balance

Generado con `npm run simular -- 2000 --doc`. No editar a mano.

2000 partidas por cantidad de jugadores, todas entre bots de nivel "picante" que solo ven lo que vería una persona en su lugar. Opciones de fábrica: sin tácticas ni comandante, con condiciones del terreno, con catapultas y castillos, con pactos desde cuatro jugadores. Semillas fijas: el resultado se puede repetir.

Compensación por jugar después: 5 (2 jug.), 3 (3 jug.), 2 (4 jug.), 2 (5 jug.), 1 (6 jug.) tropas por puesto. "Gana cuando toca" es la proporción de partidas ganadas *por cumplir ese objetivo* entre las partidas en las que alguien lo tuvo.

## 2 jugadores

- Partidas: 2000. Sin terminar en 80 rondas: 0.
- Rondas: mediana 8, promedio 9.3, 80 % entre 5 y 14. Terminan en la ronda 2 o antes: 0.1 %; en la primera: 0.05 % (meta < 0,5 %): cumple. Meta 8 a 14: cumple.
- Victorias por puesto: 48.9 % / 51.1 %. Ventaja del primero: -1.1 puntos (meta < 5): cumple.
- Cómo se gana: objetivo 84.0 %, ultimo_en_pie 13.3 %, dominio 2.8 %.
- Por partida: 3.6 catapultas, 17.1 disparos (0.1 a castillos), 1.3 castillos; cambian de manos 0.9 catapultas y caen 0.6 castillos. Hay catapultas en 97 % de las partidas y castillos en 56 % (meta > 50 %): cumple. Quien gana construyó algo en 93 %.

Objetivos: promedio 42.1 %, máximo 1.35 veces el promedio (meta < 2): cumple.

| Objetivo | Condición | Gana cuando toca | vs. promedio |
|---|---|---|---|
| Mesa mediterránea | Tener 12 países entre Europa y África y tener 26 países en total. | 56.7 % | 1.35 |
| Tango y safari | Completar América del Sur y África y tener 26 países en total. | 50.8 % | 1.21 |
| Gira europea | Completar Europa y tener 26 países en total. | 48.4 % | 1.15 |
| Las dos orillas | Tener 10 países entre América del Norte y África y tener 25 países en total. | 47.7 % | 1.13 |
| De Alaska a Ushuaia | Completar América del Norte y América del Sur y tener 26 países en total. | 46.7 % | 1.11 |
| Vuelta al Pacífico | Completar América del Sur y Oceanía y tener 26 países en total. | 44.6 % | 1.06 |
| La ruta de la seda | Completar Asia y tener 25 países en total. | 42.4 % | 1.01 |
| Pasaporte completo | Tener al menos 2 países en cada uno de los 6 continentes y tener 25 países en total. | 40.9 % | 0.97 |
| Muelle propio | Tener 19 países de los que salga una ruta marítima. | 34.3 % | 0.81 |
| Nadie desprevenido | Tener 25 países con 2 tropas o más cada uno. | 32.7 % | 0.78 |
| Pocos pero firmes | Tener 8 países con 4 tropas o más cada uno. | 31.2 % | 0.74 |
| Capitán de puerto | Controlar las dos puntas de 13 rutas marítimas. | 28.4 % | 0.68 |

## 3 jugadores

- Partidas: 2000. Sin terminar en 80 rondas: 0.
- Rondas: mediana 7, promedio 8.0, 80 % entre 4 y 13. Terminan en la ronda 2 o antes: 2.3 %; en la primera: 0.40 % (meta < 0,5 %): cumple.
- Victorias por puesto: 31.4 % / 34.4 % / 34.3 %. Ventaja del primero: -2.0 puntos (meta < 5): cumple.
- Cómo se gana: objetivo 86.9 %, dominio 13.1 %.
- Por partida: 3.1 catapultas, 13.2 disparos (0.2 a castillos), 1.4 castillos; cambian de manos 1.9 catapultas y caen 0.6 castillos. Hay catapultas en 83 % de las partidas y castillos en 56 % (meta > 50 %): cumple. Quien gana construyó algo en 72 %.

Objetivos: promedio 29.0 %, máximo 1.49 veces el promedio (meta < 2): cumple.

| Objetivo | Condición | Gana cuando toca | vs. promedio |
|---|---|---|---|
| Vuelta al Pacífico | Completar América del Sur y Oceanía y tener 20 países en total. | 43.2 % | 1.49 |
| Mesa mediterránea | Tener 11 países entre Europa y África y tener 20 países en total. | 36.8 % | 1.27 |
| Tango y safari | Completar América del Sur y África y tener 19 países en total. | 34.7 % | 1.20 |
| Gira europea | Completar Europa y tener 19 países en total. | 32.9 % | 1.13 |
| De Alaska a Ushuaia | Completar América del Norte y América del Sur y tener 19 países en total. | 30.3 % | 1.05 |
| Nadie desprevenido | Tener 17 países con 2 tropas o más cada uno. | 30.2 % | 1.04 |
| Pocos pero firmes | Tener 11 países con 4 tropas o más cada uno. | 27.9 % | 0.96 |
| Las dos orillas | Tener 9 países entre América del Norte y África y tener 18 países en total. | 27.3 % | 0.94 |
| La ruta de la seda | Completar Asia y tener 18 países en total. | 26.9 % | 0.93 |
| Muelle propio | Tener 17 países de los que salga una ruta marítima. | 21.6 % | 0.75 |
| Capitán de puerto | Controlar las dos puntas de 12 rutas marítimas. | 19.4 % | 0.67 |
| Pasaporte completo | Tener al menos 2 países en cada uno de los 6 continentes y tener 16 países en total. | 17.0 % | 0.59 |

## 4 jugadores

- Partidas: 2000. Sin terminar en 80 rondas: 0.
- Rondas: mediana 7, promedio 8.0, 80 % entre 4 y 12. Terminan en la ronda 2 o antes: 1.5 %; en la primera: 0.40 % (meta < 0,5 %): cumple.
- Victorias por puesto: 25.7 % / 25.6 % / 24.9 % / 23.8 %. Ventaja del primero: 0.7 puntos (meta < 5): cumple.
- Cómo se gana: objetivo 84.0 %, dominio 16.1 %.
- Por partida: 3.1 catapultas, 13.0 disparos (0.2 a castillos), 1.7 castillos; cambian de manos 3.0 catapultas y caen 0.7 castillos. Hay catapultas en 85 % de las partidas y castillos en 64 % (meta > 50 %): cumple. Quien gana construyó algo en 68 %.
- Pactos por partida: 2.8 firmados y 0.1 rotos. Hay alguno en 97 % de las partidas (meta > 50 %): cumple.

Objetivos: promedio 21.0 %, máximo 1.70 veces el promedio (meta < 2): cumple.

| Objetivo | Condición | Gana cuando toca | vs. promedio |
|---|---|---|---|
| Vuelta al Pacífico | Completar América del Sur y Oceanía y tener 18 países en total. | 35.5 % | 1.70 |
| Mesa mediterránea | Tener 10 países entre Europa y África y tener 18 países en total. | 26.5 % | 1.26 |
| Gira europea | Completar Europa y tener 17 países en total. | 24.1 % | 1.15 |
| De Alaska a Ushuaia | Completar América del Norte y América del Sur y tener 17 países en total. | 23.6 % | 1.12 |
| Pocos pero firmes | Tener 11 países con 4 tropas o más cada uno. | 23.5 % | 1.12 |
| Las dos orillas | Tener 8 países entre América del Norte y África y tener 16 países en total. | 22.1 % | 1.05 |
| Tango y safari | Completar América del Sur y África y tener 17 países en total. | 20.6 % | 0.98 |
| La ruta de la seda | Completar Asia y tener 17 países en total. | 19.4 % | 0.93 |
| Nadie desprevenido | Tener 16 países con 2 tropas o más cada uno. | 17.7 % | 0.84 |
| Capitán de puerto | Controlar las dos puntas de 11 rutas marítimas. | 14.9 % | 0.71 |
| Muelle propio | Tener 16 países de los que salga una ruta marítima. | 13.6 % | 0.65 |
| Pasaporte completo | Tener al menos 1 país en cada uno de los 6 continentes y tener 15 países en total. | 10.1 % | 0.48 |

## 5 jugadores

- Partidas: 2000. Sin terminar en 80 rondas: 0.
- Rondas: mediana 8, promedio 8.2, 80 % entre 5 y 12. Terminan en la ronda 2 o antes: 0.9 %; en la primera: 0.25 % (meta < 0,5 %): cumple.
- Victorias por puesto: 18.6 % / 19.4 % / 19.5 % / 20.7 % / 21.9 %. Ventaja del primero: -1.5 puntos (meta < 5): cumple.
- Cómo se gana: objetivo 83.3 %, dominio 16.7 %.
- Por partida: 4.0 catapultas, 16.0 disparos (0.2 a castillos), 1.8 castillos; cambian de manos 3.5 catapultas y caen 0.7 castillos. Hay catapultas en 92 % de las partidas y castillos en 67 % (meta > 50 %): cumple. Quien gana construyó algo en 73 %.
- Pactos por partida: 3.2 firmados y 0.1 rotos. Hay alguno en 99 % de las partidas (meta > 50 %): cumple.

Objetivos: promedio 16.6 %, máximo 1.49 veces el promedio (meta < 2): cumple.

| Objetivo | Condición | Gana cuando toca | vs. promedio |
|---|---|---|---|
| Vuelta al Pacífico | Completar América del Sur y Oceanía y tener 16 países en total. | 24.7 % | 1.49 |
| Mesa mediterránea | Tener 10 países entre Europa y África y tener 15 países en total. | 23.6 % | 1.42 |
| Pocos pero firmes | Tener 9 países con 4 tropas o más cada uno. | 21.3 % | 1.28 |
| Gira europea | Completar Europa y tener 15 países en total. | 20.4 % | 1.23 |
| Nadie desprevenido | Tener 14 países con 2 tropas o más cada uno. | 19.0 % | 1.14 |
| Las dos orillas | Tener 7 países entre América del Norte y África y tener 16 países en total. | 17.8 % | 1.07 |
| Muelle propio | Tener 14 países de los que salga una ruta marítima. | 15.9 % | 0.95 |
| De Alaska a Ushuaia | Completar América del Norte y América del Sur y tener 14 países en total. | 14.1 % | 0.84 |
| La ruta de la seda | Completar Asia y tener 15 países en total. | 13.4 % | 0.80 |
| Capitán de puerto | Controlar las dos puntas de 10 rutas marítimas. | 12.8 % | 0.77 |
| Tango y safari | Completar América del Sur y África y tener 14 países en total. | 11.6 % | 0.70 |
| Pasaporte completo | Tener al menos 1 país en cada uno de los 6 continentes y tener 12 países en total. | 5.2 % | 0.31 |

## 6 jugadores

- Partidas: 2000. Sin terminar en 80 rondas: 0.
- Rondas: mediana 8, promedio 8.3, 80 % entre 5 y 12. Terminan en la ronda 2 o antes: 0.3 %; en la primera: 0.20 % (meta < 0,5 %): cumple.
- Victorias por puesto: 14.2 % / 17.5 % / 18.2 % / 18.6 % / 16.0 % / 15.5 %. Ventaja del primero: -2.4 puntos (meta < 5): cumple.
- Cómo se gana: objetivo 81.5 %, dominio 18.5 %.
- Por partida: 4.6 catapultas, 17.4 disparos (0.2 a castillos), 2.0 castillos; cambian de manos 4.4 catapultas y caen 0.8 castillos. Hay catapultas en 96 % de las partidas y castillos en 74 % (meta > 50 %): cumple. Quien gana construyó algo en 73 %.
- Pactos por partida: 3.6 firmados y 0.1 rotos. Hay alguno en 99 % de las partidas (meta > 50 %): cumple.

Objetivos: promedio 13.5 %, máximo 1.47 veces el promedio (meta < 2): cumple.

| Objetivo | Condición | Gana cuando toca | vs. promedio |
|---|---|---|---|
| Mesa mediterránea | Tener 9 países entre Europa y África y tener 15 países en total. | 19.8 % | 1.47 |
| Vuelta al Pacífico | Completar América del Sur y Oceanía y tener 15 países en total. | 18.2 % | 1.34 |
| Las dos orillas | Tener 7 países entre América del Norte y África y tener 15 países en total. | 17.4 % | 1.28 |
| Nadie desprevenido | Tener 13 países con 2 tropas o más cada uno. | 16.1 % | 1.19 |
| Pocos pero firmes | Tener 10 países con 4 tropas o más cada uno. | 15.4 % | 1.14 |
| Gira europea | Completar Europa y tener 14 países en total. | 15.2 % | 1.12 |
| La ruta de la seda | Completar Asia y tener 13 países en total. | 13.5 % | 1.00 |
| Capitán de puerto | Controlar las dos puntas de 9 rutas marítimas. | 12.4 % | 0.92 |
| De Alaska a Ushuaia | Completar América del Norte y América del Sur y tener 14 países en total. | 12.3 % | 0.91 |
| Muelle propio | Tener 14 países de los que salga una ruta marítima. | 11.2 % | 0.83 |
| Tango y safari | Completar América del Sur y África y tener 13 países en total. | 7.1 % | 0.52 |
| Pasaporte completo | Tener al menos 1 país en cada uno de los 6 continentes y tener 10 países en total. | 3.8 % | 0.28 |

## 2 contra 2 (Dominio conjunto: 30)

- Partidas: 2000. Sin terminar en 80 rondas: 0.
- Rondas: mediana 7, promedio 7.8, 80 % entre 5 y 12. Terminan en la ronda 2 o antes: 0.0 %; en la primera: 0.00 % (meta < 0,5 %): cumple.
- Victorias por puesto: 25.9 % / 27.2 % / 24.1 % / 22.8 %. Ventaja del equipo que empieza: 0.0 puntos (meta < 5): cumple.
- Cómo se gana: dominio 100.0 %.
- Por partida: 4.2 catapultas, 16.9 disparos (0.4 a castillos), 2.2 castillos; cambian de manos 4.1 catapultas y caen 1.0 castillos. Hay catapultas en 96 % de las partidas y castillos en 73 % (meta > 50 %): cumple. Quien gana construyó algo en 73 %.
- Entre compañeros, por partida: 1.2 pases de tropas y 8.2 cartas. Hay pases en 59 % de las partidas y cartas en 100 % (meta > 50 %): cumple.
