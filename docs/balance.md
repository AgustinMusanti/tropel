# Balance

Generado con `npm run simular -- 2000 --doc`. No editar a mano.

2000 partidas por cantidad de jugadores, todas entre bots de nivel "picante" que solo ven lo que vería una persona en su lugar. Opciones de fábrica: sin tácticas ni comandante, con condiciones del terreno, con catapultas y castillos. Semillas fijas: el resultado se puede repetir.

Compensación por jugar después: 5 (2 jug.), 3 (3 jug.), 2 (4 jug.), 2 (5 jug.), 1 (6 jug.) tropas por puesto. "Gana cuando toca" es la proporción de partidas ganadas *por cumplir ese objetivo* entre las partidas en las que alguien lo tuvo.

## 2 jugadores

- Partidas: 2000. Sin terminar en 80 rondas: 0.
- Rondas: mediana 8, promedio 9.4, 80 % entre 5 y 15. Terminan en la ronda 2 o antes: 0.1 %; en la primera: 0.00 % (meta < 0,5 %): cumple. Meta 8 a 14: cumple.
- Victorias por puesto: 48.4 % / 51.6 %. Ventaja del primero: -1.6 puntos (meta < 5): cumple.
- Cómo se gana: objetivo 83.7 %, ultimo_en_pie 13.1 %, dominio 3.3 %.
- Por partida: 3.6 catapultas, 17.2 disparos (0.1 a castillos), 1.3 castillos; cambian de manos 0.9 catapultas y caen 0.6 castillos. Hay catapultas en 97 % de las partidas y castillos en 56 % (meta > 50 %): cumple. Quien gana construyó algo en 94 %.

Objetivos: promedio 42.0 %, máximo 1.34 veces el promedio (meta < 2): cumple.

| Objetivo | Condición | Gana cuando toca | vs. promedio |
|---|---|---|---|
| Mesa mediterránea | Tener 12 países entre Europa y África y tener 26 países en total. | 56.1 % | 1.34 |
| De Alaska a Ushuaia | Completar América del Norte y América del Sur y tener 26 países en total. | 48.9 % | 1.17 |
| Vuelta al Pacífico | Completar América del Sur y Oceanía y tener 26 países en total. | 48.0 % | 1.14 |
| Tango y safari | Completar América del Sur y África y tener 26 países en total. | 45.3 % | 1.08 |
| La ruta de la seda | Completar Asia y tener 25 países en total. | 44.5 % | 1.06 |
| Las dos orillas | Tener 10 países entre América del Norte y África y tener 25 países en total. | 42.7 % | 1.02 |
| Gira europea | Completar Europa y tener 26 países en total. | 42.1 % | 1.00 |
| Pasaporte completo | Tener al menos 2 países en cada uno de los 6 continentes y tener 25 países en total. | 38.8 % | 0.93 |
| Nadie desprevenido | Tener 25 países con 2 tropas o más cada uno. | 37.4 % | 0.89 |
| Capitán de puerto | Controlar las dos puntas de 13 rutas marítimas. | 33.9 % | 0.81 |
| Pocos pero firmes | Tener 8 países con 4 tropas o más cada uno. | 33.2 % | 0.79 |
| Muelle propio | Tener 19 países de los que salga una ruta marítima. | 32.6 % | 0.78 |

## 3 jugadores

- Partidas: 2000. Sin terminar en 80 rondas: 0.
- Rondas: mediana 7, promedio 7.7, 80 % entre 4 y 12. Terminan en la ronda 2 o antes: 2.6 %; en la primera: 0.30 % (meta < 0,5 %): cumple.
- Victorias por puesto: 32.9 % / 32.6 % / 34.6 %. Ventaja del primero: -0.5 puntos (meta < 5): cumple.
- Cómo se gana: objetivo 86.6 %, dominio 13.5 %.
- Por partida: 3.1 catapultas, 12.4 disparos (0.2 a castillos), 1.3 castillos; cambian de manos 1.7 catapultas y caen 0.5 castillos. Hay catapultas en 84 % de las partidas y castillos en 56 % (meta > 50 %): cumple. Quien gana construyó algo en 73 %.

Objetivos: promedio 28.9 %, máximo 1.56 veces el promedio (meta < 2): cumple.

| Objetivo | Condición | Gana cuando toca | vs. promedio |
|---|---|---|---|
| Vuelta al Pacífico | Completar América del Sur y Oceanía y tener 20 países en total. | 45.1 % | 1.56 |
| Mesa mediterránea | Tener 11 países entre Europa y África y tener 20 países en total. | 37.2 % | 1.29 |
| De Alaska a Ushuaia | Completar América del Norte y América del Sur y tener 19 países en total. | 35.9 % | 1.24 |
| Tango y safari | Completar América del Sur y África y tener 19 países en total. | 32.0 % | 1.11 |
| Nadie desprevenido | Tener 17 países con 2 tropas o más cada uno. | 31.2 % | 1.08 |
| Gira europea | Completar Europa y tener 19 países en total. | 29.6 % | 1.02 |
| Pocos pero firmes | Tener 11 países con 4 tropas o más cada uno. | 27.1 % | 0.94 |
| La ruta de la seda | Completar Asia y tener 18 países en total. | 25.9 % | 0.90 |
| Las dos orillas | Tener 9 países entre América del Norte y África y tener 18 países en total. | 25.9 % | 0.89 |
| Muelle propio | Tener 17 países de los que salga una ruta marítima. | 20.2 % | 0.70 |
| Capitán de puerto | Controlar las dos puntas de 12 rutas marítimas. | 19.0 % | 0.66 |
| Pasaporte completo | Tener al menos 2 países en cada uno de los 6 continentes y tener 16 países en total. | 18.0 % | 0.62 |

## 4 jugadores

- Partidas: 2000. Sin terminar en 80 rondas: 0.
- Rondas: mediana 7, promedio 8.1, 80 % entre 4 y 13. Terminan en la ronda 2 o antes: 1.8 %; en la primera: 0.35 % (meta < 0,5 %): cumple.
- Victorias por puesto: 23.5 % / 26.2 % / 25.1 % / 25.2 %. Ventaja del primero: -1.5 puntos (meta < 5): cumple.
- Cómo se gana: objetivo 88.9 %, dominio 11.1 %.
- Por partida: 3.0 catapultas, 13.1 disparos (0.2 a castillos), 1.7 castillos; cambian de manos 3.0 catapultas y caen 0.8 castillos. Hay catapultas en 83 % de las partidas y castillos en 63 % (meta > 50 %): cumple. Quien gana construyó algo en 65 %.

Objetivos: promedio 22.2 %, máximo 1.90 veces el promedio (meta < 2): cumple.

| Objetivo | Condición | Gana cuando toca | vs. promedio |
|---|---|---|---|
| Vuelta al Pacífico | Completar América del Sur y Oceanía y tener 18 países en total. | 42.3 % | 1.90 |
| De Alaska a Ushuaia | Completar América del Norte y América del Sur y tener 17 países en total. | 26.7 % | 1.20 |
| Pocos pero firmes | Tener 11 países con 4 tropas o más cada uno. | 25.0 % | 1.12 |
| Tango y safari | Completar América del Sur y África y tener 17 países en total. | 23.6 % | 1.06 |
| Mesa mediterránea | Tener 10 países entre Europa y África y tener 18 países en total. | 23.0 % | 1.03 |
| Las dos orillas | Tener 8 países entre América del Norte y África y tener 16 países en total. | 22.7 % | 1.02 |
| Gira europea | Completar Europa y tener 17 países en total. | 21.4 % | 0.96 |
| Capitán de puerto | Controlar las dos puntas de 11 rutas marítimas. | 19.8 % | 0.89 |
| La ruta de la seda | Completar Asia y tener 17 países en total. | 19.4 % | 0.87 |
| Nadie desprevenido | Tener 16 países con 2 tropas o más cada uno. | 18.4 % | 0.83 |
| Muelle propio | Tener 16 países de los que salga una ruta marítima. | 14.1 % | 0.63 |
| Pasaporte completo | Tener al menos 1 país en cada uno de los 6 continentes y tener 15 países en total. | 10.4 % | 0.47 |

## 5 jugadores

- Partidas: 2000. Sin terminar en 80 rondas: 0.
- Rondas: mediana 8, promedio 8.1, 80 % entre 5 y 12. Terminan en la ronda 2 o antes: 1.1 %; en la primera: 0.45 % (meta < 0,5 %): cumple.
- Victorias por puesto: 16.2 % / 20.0 % / 22.3 % / 19.9 % / 21.6 %. Ventaja del primero: -3.8 puntos (meta < 5): cumple.
- Cómo se gana: objetivo 88.3 %, dominio 11.7 %.
- Por partida: 3.9 catapultas, 15.6 disparos (0.2 a castillos), 1.8 castillos; cambian de manos 3.6 catapultas y caen 0.8 castillos. Hay catapultas en 90 % de las partidas y castillos en 68 % (meta > 50 %): cumple. Quien gana construyó algo en 67 %.

Objetivos: promedio 17.7 %, máximo 1.64 veces el promedio (meta < 2): cumple.

| Objetivo | Condición | Gana cuando toca | vs. promedio |
|---|---|---|---|
| Vuelta al Pacífico | Completar América del Sur y Oceanía y tener 16 países en total. | 29.0 % | 1.64 |
| Mesa mediterránea | Tener 10 países entre Europa y África y tener 15 países en total. | 21.8 % | 1.23 |
| Gira europea | Completar Europa y tener 15 países en total. | 19.3 % | 1.09 |
| Las dos orillas | Tener 7 países entre América del Norte y África y tener 16 países en total. | 19.2 % | 1.09 |
| Pocos pero firmes | Tener 9 países con 4 tropas o más cada uno. | 19.2 % | 1.08 |
| De Alaska a Ushuaia | Completar América del Norte y América del Sur y tener 14 países en total. | 18.7 % | 1.06 |
| Capitán de puerto | Controlar las dos puntas de 10 rutas marítimas. | 17.7 % | 1.00 |
| Nadie desprevenido | Tener 14 países con 2 tropas o más cada uno. | 17.1 % | 0.97 |
| La ruta de la seda | Completar Asia y tener 15 países en total. | 16.3 % | 0.92 |
| Muelle propio | Tener 14 países de los que salga una ruta marítima. | 15.0 % | 0.85 |
| Tango y safari | Completar América del Sur y África y tener 14 países en total. | 12.4 % | 0.70 |
| Pasaporte completo | Tener al menos 1 país en cada uno de los 6 continentes y tener 12 países en total. | 6.3 % | 0.36 |

## 6 jugadores

- Partidas: 2000. Sin terminar en 80 rondas: 0.
- Rondas: mediana 8, promedio 8.2, 80 % entre 5 y 12. Terminan en la ronda 2 o antes: 0.5 %; en la primera: 0.20 % (meta < 0,5 %): cumple.
- Victorias por puesto: 14.1 % / 18.8 % / 18.6 % / 17.6 % / 16.7 % / 14.1 %. Ventaja del primero: -2.5 puntos (meta < 5): cumple.
- Cómo se gana: objetivo 84.5 %, dominio 15.6 %.
- Por partida: 4.5 catapultas, 17.1 disparos (0.2 a castillos), 2.0 castillos; cambian de manos 4.2 catapultas y caen 0.9 castillos. Hay catapultas en 95 % de las partidas y castillos en 74 % (meta > 50 %): cumple. Quien gana construyó algo en 72 %.

Objetivos: promedio 14.0 %, máximo 1.63 veces el promedio (meta < 2): cumple.

| Objetivo | Condición | Gana cuando toca | vs. promedio |
|---|---|---|---|
| Vuelta al Pacífico | Completar América del Sur y Oceanía y tener 15 países en total. | 22.9 % | 1.63 |
| Mesa mediterránea | Tener 9 países entre Europa y África y tener 15 países en total. | 19.5 % | 1.39 |
| Nadie desprevenido | Tener 13 países con 2 tropas o más cada uno. | 16.4 % | 1.17 |
| Las dos orillas | Tener 7 países entre América del Norte y África y tener 15 países en total. | 16.2 % | 1.16 |
| La ruta de la seda | Completar Asia y tener 13 países en total. | 15.5 % | 1.11 |
| Gira europea | Completar Europa y tener 14 países en total. | 15.1 % | 1.08 |
| Capitán de puerto | Controlar las dos puntas de 9 rutas marítimas. | 14.8 % | 1.06 |
| Pocos pero firmes | Tener 10 países con 4 tropas o más cada uno. | 14.6 % | 1.04 |
| De Alaska a Ushuaia | Completar América del Norte y América del Sur y tener 14 países en total. | 11.1 % | 0.79 |
| Tango y safari | Completar América del Sur y África y tener 13 países en total. | 9.4 % | 0.67 |
| Muelle propio | Tener 14 países de los que salga una ruta marítima. | 8.7 % | 0.62 |
| Pasaporte completo | Tener al menos 1 país en cada uno de los 6 continentes y tener 10 países en total. | 4.0 % | 0.29 |
