# Carcasa carrier 92 × 62 mm

Variante de carcasa para la **PCB portadora de 92 × 62 mm**. Mantiene la placa
suspendida sobre la batería y deja los módulos hacia arriba.

![Carcasa carrier · base](preview-base.png)

![Carcasa carrier · plano A3](plano-mecanico.png)

## Dimensiones

- **Exteriores:** 100 × 70 × 40 mm.
- **Base:** 37,6 mm de alto; tapa 2,4 mm.
- **PCB:** 92 × 62 mm, apoyada a **z = 13,4 mm**.
- **Batería:** LiPo 50 × 34 × 10 mm máxima, bajo la PCB.
- **Standoffs de PCB:** 3 × M3 en `(-36, -22)`, `(36, -22)` y `(0, -27,5)`.
- **Tornillos de tapa:** 4 × M3 en `(±42, ±27)`.
- **BNC:** lateral derecho, centro a `y = 18`, `z = 20`.
- **TRS:** lateral derecho, centro a `y = 3,5`, `z = 20`.
- **USB-C:** pared trasera, `x = 22`, `z = 16,5`.
- **Interruptor:** pared frontal, `x = -10`, `z = 10`.

## Archivos

| Archivo | Contenido |
| --- | --- |
| `build.js` | Fuente paramétrica Manifold de la carcasa carrier |
| `stl/timecode-box-base.stl` | Base inferior |
| `stl/timecode-box-lid.stl` | Tapa con ventana OLED |
| `plano-mecanico.pdf` | Plano A3 1:1 con vistas, cotas y BOM |
| `plano-mecanico.svg` | Plano editable |
| `plano-mecanico.png` | Previsualización del plano |
| `preview-base.svg/.png` | Vista isométrica de la base |
| `preview-lid.svg/.png` | Vista isométrica de la tapa |
| `draw-plano.js` | Generador del plano |
| `preview.js` / `validate.js` | Render isométrico y validación de los STL |

## Montaje

1. Imprime base y tapa en PETG/ABS, capa 0,2 mm, 3 perímetros y 20–30 % de
   relleno.
2. Instala 7 insertos térmicos M3×5×4,2: 3 en los standoffs de la PCB y 4 en los
   jefes de la tapa.
3. Coloca la LiPo de 50 × 34 × 10 mm en el alojamiento central.
4. Atornilla la PCB de 92 × 62 mm sobre los 3 standoffs con tornillos M3×10.
5. Monta el BNC y el TRS en el lateral derecho, el USB-C en la parte trasera y el
   interruptor en el frontal.
6. Conecta el OLED de la tapa al header J3 de la PCB con 4 cables.
7. Cierra la tapa con 4 tornillos M3×10.

## Validación

- `Manifold.status()`: `NoError` en base y tapa.
- Base: 5.408 triángulos, 0 aristas abiertas, 0 no-manifold, 0 degenerados,
  50,25 cm³.
- Tapa: 3.504 triángulos, 0 aristas abiertas, 0 no-manifold, 0 degenerados,
  16,57 cm³.
- Caja envolvente: 100 × 70 × 40 mm.
- Plano A3: 420 × 297 mm, escala 1:1.

## Limitaciones

- Es un diseño de referencia; imprime una prueba antes de producir.
- La altura útil sobre la PCB es de ~22,6 mm hasta la cara inferior de la tapa;
  comprueba la altura real de tus módulos.
- El USB-C del TP4056 debe quedar alineado con el cutout trasero; si no, usa una
  extensión de panel.
- La PCB se fija con 3 tornillos; no fuerces la placa al atornillarla.
- La ventana OLED está en la tapa; el módulo OLED no va soldado en la PCB, se
  conecta a J3.
