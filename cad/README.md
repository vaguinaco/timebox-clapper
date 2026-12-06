# CAD y plano mecánico — Timecode Box

> Esta es la variante para **módulos montados en la bandeja**. Para la PCB
> portadora de 92 × 62 mm, usa [`carrier/README.md`](carrier/README.md).

Carcasa de referencia para el nodo esclavo ESP32-C3, diseñada para imprimir en
PETG o ABS y montar con insertos térmicos M3.

- **Dimensiones exteriores:** 100 × 70 × 34 mm.
- **Volumen de material:** base 44,57 cm³ · tapa 16,57 cm³.
- **Malla:** manifold, sin aristas abiertas ni triángulos degenerados.
- **Plano:** A3 horizontal a escala 1:1.

![Vista de la carcasa inferior](preview-base.png)

![Vista de la tapa](preview-lid.png)

## Archivos

| Archivo | Contenido |
| --- | --- |
| `build.js` | Fuente paramétrica Manifold: base, tapa, alojamientos y cutouts |
| `stl/timecode-box-base.stl` | Carcasa inferior lista para laminar |
| `stl/timecode-box-lid.stl` | Tapa con ventana OLED |
| `plano-mecanico.pdf` | Plano A3 1:1 con vistas, cotas, notas y BOM |
| `plano-mecanico.svg` | Plano editable |
| `plano-mecanico.png` | Previsualización del plano |
| `preview-base.svg/.png` | Vista isométrica de verificación de la base |
| `preview-lid.svg/.png` | Vista isométrica de verificación de la tapa |
| `validate.js` | Comprobación de estanqueidad y volumen de los STL |
| `preview.js` | Render isométrico de los STL |
| `draw-plano.js` | Generador del plano SVG |

## Supuestos dimensionales

El CAD está ajustado a módulos habituales. Si tu variante cambia, edita el objeto
`P` al principio de `build.js`.

| Componente | Dimensiones usadas |
| --- | --- |
| ESP32-C3 SuperMini / Zero | 22,5 × 18 × 5 mm |
| DS3231 con CR2032 | 38 × 22 × 14 mm |
| OLED SSD1306 0,96" | 27,3 × 27,8 × 4 mm |
| TP4056 con USB-C | 28 × 17 × 4 mm |
| Batería LiPo | 50 × 34 × 10 mm máximo |
| Placa LTC (pasiva o activa) | 30 × 20 × 3 mm |
| BNC de panel | Agujero Ø12,5 mm |
| Jack TRS 3,5 mm | Agujero Ø6,5 mm |
| USB-C | Cutout 10 × 4,5 mm |
| Interruptor deslizante | Cutout 8 × 4 mm |

Notas:

- La batería entra en un alojamiento de 50 × 34 mm con 3 mm de reborde. Si usas
  una LiPo más grande, aumenta `P.D` o mueve los módulos.
- El TP4056 se coloca con su puerto USB-C hacia la pared trasera. Si usas un
  modelo con micro-USB o un panel USB-C remoto, ajusta el cutout.
- El conector BNC debe tener una profundidad interior máxima de ~20 mm. Si tu
  modelo es más profundo, desplaza el DS3231 o usa un BNC de panel corto.
- El marco de la placa LTC solo la centra; los componentes pueden sobresalir
  hacia arriba. Comprueba la altura del driver BNC activo antes de cerrar.

## Impresión

- **Material:** PETG (recomendado) o ABS/ASA. PLA también sirve para prototipos,
  pero es más frágil cerca de los insertos.
- **Altura de capa:** 0,2 mm.
- **Perímetros:** 3.
- **Relleno:** 20–30 %.
- **Soportes:** base con la cara inferior en la cama; añade soportes en los
  agujeros BNC/TRS si tu laminador los necesita. Tapa con la cara exterior hacia
  abajo: la ventana y los avellanados quedan limpios y el labio se imprime
  vertical.
- **Insertos:** M3 × 5 × 4,2 mm, instalados con soldador a ~250 °C.
- **Tornillos:** 4 × M3 × 10 mm.
- **Tolerancia general:** ±0,2 mm. Imprime una prueba antes de producción.

## Montaje

1. Imprime base y tapa. Retira soportes y repasa los agujeros con una broca
   del diámetro nominal.
2. Instala los cuatro insertos M3 en los jefes de la base.
3. Monta el BNC, el TRS, el USB-C y el interruptor en sus cutouts.
4. Coloca la LiPo en su alojamiento con una tira de velcro o espuma.
5. Fija el TP4056, el DS3231, el ESP32-C3 y la placa LTC en sus marcos con cinta
   de espuma de 1 mm o tornillos M2,5.
6. Conecta I2C, alimentación y LTC. Verifica el funcionamiento antes de cerrar.
7. Pega el OLED en el marco de la tapa con cinta de espuma y conecta el cable.
8. Cierra la tapa, comprueba que el labio entra sin forzar y aprieta los cuatro
   tornillos en cruz.

## Lista de piezas

| Pieza | Cantidad |
| --- | --- |
| Carcasa inferior | 1 |
| Tapa | 1 |
| Inserto térmico M3 × 5 × 4,2 | 4 |
| Tornillo M3 × 10 | 4 |
| BNC de panel 75 Ω | 1 |
| Jack TRS 3,5 mm de panel | 1 |
| USB-C de panel o TP4056 con USB-C | 1 |
| Interruptor 8 × 4 mm | 1 |

## Validación

- `Manifold.status()`: `NoError` en base y tapa.
- Base: 7.048 triángulos, 0 aristas abiertas, 0 no-manifold, 0 degenerados,
  44,57 cm³.
- Tapa: 3.872 triángulos, 0 aristas abiertas, 0 no-manifold, 0 degenerados,
  16,57 cm³.
- Caja envolvente: 100 × 70 × 31,6 mm (base) y 100 × 70 × 34 mm (con tapa).
- PDF A3: 420 × 297 mm, escala 1:1.

Todavía **no se ha validado con una impresión física**. Es un diseño de
referencia: comprueba tolerancias, altura de conectores y encaje de tus módulos
reales antes de fabricar varias unidades.

## Reconstruir

```bash
cd cad
npm install
npm run all
```

`npm run all` regenera los STL, las vistas isométricas y el SVG del plano. Para
volver a generar el PDF/PNG del plano con Chrome:

```powershell
& "C:\Program Files\Google\Chrome\Application\chrome.exe" `
  --headless=new --disable-gpu --no-pdf-header-footer `
  --print-to-pdf="plano-mecanico.pdf" `
  "file:///C:/ruta/al/proyecto/cad/plano-mecanico.svg"
```

El plano también se puede abrir y editar directamente en Inkscape o Illustrator.
