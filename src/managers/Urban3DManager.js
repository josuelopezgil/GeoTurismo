/*
==================================================
URBAN 3D MANAGER
GeoViewer Framework
==================================================
*/

import {

    OpenFreeMapProvider,

    addProviderSource,

    addProviderBuildings,

    removeProviderBuildings

}
from "../providers/OpenFreeMapProvider";

export function activate3D(map) {

    if (!map)
        return;

    map.easeTo({

        pitch: 60,

        bearing: -20,

        duration: 1200

    });

}

/*
==================================================
DESACTIVAR MODO 3D
==================================================
*/

export function deactivate3D(map) {

    if (!map)
        return;

    map.easeTo({

        pitch: 0,

        bearing: 0,

        duration: 1200

    });

    // La visibilidad de edificios se controla desde la casilla del panel.
    // Cambiar el mapa base solo restablece la cámara y conserva esa selección.

}

/*
==================================================
AGREGAR EDIFICIOS
==================================================
*/

/* export function addBuildings(map) {

    if (!map)
        return;

    if (map.getLayer("3d-buildings"))
        return;

    console.log("Creando capa de edificios...");

} */

export function addBuildings(map) {

    addProviderSource(map);

    addProviderBuildings(map);

}

/*
==================================================
ELIMINAR EDIFICIOS
==================================================
*/

export function removeBuildings(map) {

    removeProviderBuildings(map);

}

/*
==================================================
PROVEEDOR ACTIVO
==================================================
*/

export function getProvider() {

    return OpenFreeMapProvider;

}
