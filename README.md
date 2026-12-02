# GLEF Desarrollos y Propiedades

Sitio web de GLEF. Publicado en Netlify.

Las propiedades se editan en `index.html`, en el bloque `PROPIEDADES`.
Los datos de contacto están en el bloque `CONFIG`.

## Fichas, links y catálogo
`python3 tools/build_fichas.py` regenera, a partir de los datos de `index.html`:
- `p/<id>/` página propia de cada propiedad (link para compartir, con vista previa en WhatsApp)
- `fichas/<id>.pdf` ficha en PDF de cada propiedad
- `catalogo.pdf` catálogo con todas las propiedades disponibles

Correrlo cada vez que se agrega, cambia o saca una propiedad.
