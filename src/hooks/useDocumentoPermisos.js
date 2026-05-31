import { useState, useEffect } from 'react';
import { obtenerPermisoDocumento } from '../services/documentoService';

export const PERMISOS = {
    LECTURA: 'LECTURA',
    EDICION: 'EDICION',
    ADMINISTRACION: 'ADMINISTRACION',
    PROPIETARIO: 'PROPIETARIO'
};

export function useDocumentoPermisos(usuarioId, carpetaId, documentoId) {
    const [permiso, setPermiso] = useState(null);
    const [cargandoPermiso, setCargandoPermiso] = useState(true);

    useEffect(() => {
        const fetchPermiso = async () => {
            if (!usuarioId || !documentoId) {
                setCargandoPermiso(false);
                return;
            }
            try {
                const data = await obtenerPermisoDocumento(usuarioId, carpetaId, documentoId);
                setPermiso(data.permiso || PERMISOS.PROPIETARIO);
            } catch (error) {
                // Si falla (documento propio o error), asumimos propietario
                setPermiso(PERMISOS.PROPIETARIO);
            } finally {
                setCargandoPermiso(false);
            }
        };
        fetchPermiso();
    }, [usuarioId, documentoId]);

    const esPropietario = permiso === PERMISOS.PROPIETARIO;
    const esSoloLectura = permiso === PERMISOS.LECTURA;
    const puedeEditar = [PERMISOS.EDICION, PERMISOS.ADMINISTRACION, PERMISOS.PROPIETARIO].includes(permiso);
    const puedeCompartir = [PERMISOS.ADMINISTRACION, PERMISOS.PROPIETARIO].includes(permiso);
    const puedeEliminar = esPropietario;

    return {
        permiso,
        cargandoPermiso,
        esPropietario,
        esSoloLectura,
        puedeEditar,
        puedeCompartir,
        puedeEliminar
    };
}