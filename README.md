# Modelo AR

Aplicación web para visualizar modelos de Sketchfab y archivos `.glb` o descargas glTF `.zip` en realidad aumentada desde un celular compatible.

## Uso

- **Sketchfab:** pega el enlace del modelo y pulsa **Abrir**. Si hay un token guardado, la app descarga el modelo con sus texturas y lo prepara para AR automáticamente; si no, muestra el visor de Sketchfab y el botón **Agregar token para ver en AR**.
- **Token API:** escríbelo una sola vez y pulsa **Guardar**. Para cambiarlo o borrarlo usa **Configurar** o el botón ⚙ de la parte superior. Si Sketchfab lo rechaza, se borra y se vuelve a pedir.
- **Archivo:** selecciona un `.glb` o el `.zip` glTF descargado de Sketchfab. El ZIP se convierte a GLB en el navegador con todas sus texturas.
- **AR:** toca **Ver en AR** en un celular compatible. Android usa WebXR (Chrome con Servicios de Google Play para RA), que muestra las texturas con el mismo motor del visor. iPhone usa Quick Look con el USDZ de Sketchfab o, si no existe, uno generado a partir del GLB. El funcionamiento final depende del dispositivo, navegador y modelo.

### Colocar en piso, pared o techo

En un navegador con WebXR, abre la app por HTTPS, carga un modelo y elige uno de los cubos debajo del visor (cara inferior para piso, lateral para pared o superior para techo) y pulsa **Iniciar AR**. **AR clásica** conserva el visor original con sus gestos.

1. Elige **Piso**, **Pared** o **Techo** y apunta al centro de la superficie. Mueve lentamente el celular hasta que aparezca el modelo.
2. Pulsa **Colocar** para fijarlo. **Reubicar** o elegir otra superficie vuelve a buscar un plano.
3. Ajusta **Altura Y** entre −300 y +300 cm respecto al punto de apoyo. Los valores positivos siempre suben el modelo. **Tamaño** cambia la escala sin desplazar el apoyo. **Restablecer** vuelve a 0 cm y 100 %.

El modelo conserva su vertical. En el piso se apoya por la base, en el techo por arriba y en la pared por detrás (frente hacia +Z). La detección depende de los planos que reporte el dispositivo. Si no reconoce un techo liso, prueba a colocar el modelo en el piso y subirlo con Y. Ese ajuste manual no mide la altura del techo.

El modo por superficie requiere WebXR con detección de planos mediante hit-test y controles HTML superpuestos. Quick Look en iPhone y el visor incrustado de Sketchfab tienen sus propios controles.

### Animaciones

Si el GLB o glTF descargado incluye animaciones, la primera se reproduce automáticamente. Usa el selector y **Pausar** o **Reproducir** en la vista 3D y en AR por superficie. Al salir se recupera la selección previa del visor. La descarga puede omitir animaciones visibles en Sketchfab. En Quick Look la reproducción depende del USDZ.

### Texturas

Muchos modelos de Sketchfab usan materiales `KHR_materials_pbrSpecularGlossiness`, que el visor actual ya no soporta y que hacían que el modelo saliera gris o no cargara. La app los convierte a metallic-roughness al cargar: la textura de color pasa a `baseColorTexture` y el brillo (canal alfa) se convierte en una textura de rugosidad.

### Privacidad del token

El token se guarda en el `localStorage` de este navegador (solo en tu dispositivo) y se envía únicamente a `api.sketchfab.com`. No se guarda en el repositorio ni en ningún servidor de esta aplicación. Cualquiera con acceso a este navegador podría leerlo: en equipos compartidos usa **Borrar token** al terminar. **No publiques ni compartas tu token:** Sketchfab indica que permite realizar cambios en tu cuenta.

Los modelos descargados de Sketchfab conservan el enlace a su autor, licencia y página de origen cuando la API proporciona esos datos. Respeta la licencia del modelo al reutilizarlo.

## Archivos

- `index.html`: interfaz adaptable a móvil.
- `surfaces.js` y `placement.js`: sesión WebXR con Three.js, detección de superficies y posición del modelo.
- `app.js`: token guardado, validación de enlaces, solicitud de descarga, conversión glTF ZIP → GLB (con conversión de materiales) y visor AR.

## Pruebas locales

Con Node.js 24, ejecuta `npm install --no-save --package-lock=false three@0.180.0` y después `node tests/verify.cjs`. Las pruebas cubren la clasificación de planos, el apoyo a distintas escalas y alturas y una pista de animación sintética. Para validar la cámara, prueba las tres superficies en un celular compatible, cambia de modo, reubica el modelo y sal y vuelve a entrar en AR.

## Limitaciones

- Los archivos comprimidos tienen un límite de 90 MB y el contenido descomprimido de 180 MB para evitar agotar la memoria del celular.
- Algunas extensiones glTF o texturas pueden no ser compatibles con el visor. Si falla, prueba un GLB optimizado.
- Un enlace de Sketchfab sin permiso de descarga solo muestra su visor incrustado; no permite convertir el modelo a AR desde la app.
- Android no usa Scene Viewer porque no puede abrir modelos cargados en memoria (`blob:`); se necesita WebXR.
