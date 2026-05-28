import axios from "axios";

const API_URL = "http://localhost:8080/api/tfg-editor/usuario/";

const token = sessionStorage.getItem("token");

/**
 * Comparte un recurso (documento o carpeta) con otro usuario
 * @param {number} usuarioId - ID del usuario que comparte (propietario)
 * @param {Object} dto - Datos de compartición
 * @param {number} dto.recursoId - ID del recurso
 * @param {string} dto.tipoRecurso - Tipo: "DOCUMENTO" o "CARPETA"
 * @param {number} dto.usuarioDestinoId - ID del usuario destino
 * @param {string} dto.nivelPermiso - Nivel: "LECTURA", "COMENTARIO", "EDICION", "ADMINISTRACION"
 * @returns {Promise<Object>} Datos del permiso creado
 */
export const compartirRecurso = async (usuarioId, dto) => {
    try {
        const response = await axios.post(`${API_URL}`+usuarioId+`/compartir`, dto, {
            headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json"
            }
        });
        return response.data;
    } catch (error) {
        throw error.response?.data || error.message;
    }
};

/**
 * Obtiene la lista de usuarios con los que está compartido un recurso
 * @param {number} usuarioId - ID del usuario autenticado
 * @param {number} recursoId - ID del documento o carpeta
 * @param {string} tipo - Tipo de recurso: "DOCUMENTO" o "CARPETA"
 * @returns {Promise<Array>} Lista de permisos
 */
export const obtenerPermisosRecurso = async (usuarioId, recursoId, tipo) => {
    try {
        const response = await axios.get(`${API_URL}`+usuarioId+`/compartir/recurso/`+recursoId+`?tipo=`+tipo, {
            headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json"
            }
        });
        return response.data;
    } catch (error) {
        throw error.response?.data || error.message;
    }
};

/**
 * Actualiza el nivel de permiso de un usuario sobre un recurso
 * @param {number} usuarioId - ID del usuario autenticado
 * @param {number} permisoId - ID del permiso
 * @param {string} nivel - Nuevo nivel de permiso
 * @returns {Promise<Object>} Permiso actualizado
 */
export const actualizarPermiso = async (usuarioId, permisoId, nivel) => {
    try {
        const response = await axios.put(`${API_URL}`+usuarioId+`/compartir/`+permisoId+`?nivel=`+nivel, null, {
            headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json"
            }
        });
        return response.data;
    } catch (error) {
        throw error.response?.data || error.message;
    }
};

/**
 * Revoca el acceso de un usuario a un recurso
 * @param {number} usuarioId - ID del usuario autenticado
 * @param {number} permisoId - ID del permiso a eliminar
 * @returns {Promise<void>}
 */
export const revocarPermiso = async (usuarioId, permisoId) => {
    try {
        await axios.delete(`${API_URL}`+usuarioId+`/compartir/`+permisoId, {
            headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json"
            }
        });
    } catch (error) {
        throw error.response?.data || error.message;
    }
};

/**
 * Obtiene la lista de recursos compartidos con el usuario actual
 * @param {number} usuarioId - ID del usuario autenticado
 * @returns {Promise<Array>} Lista de permisos
 */
export const obtenerCompartidosConmigo = async (usuarioId) => {
    try {
        const response = await axios.get(`${API_URL}`+usuarioId+`/compartir/conmigo`, {
            headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json"
            }
        });
        return response.data;
    } catch (error) {
        throw error.response?.data || error.message;
    }
};

/**
 * Busca usuarios por nombre o email para compartir
 * @param {number} usuarioId - ID del usuario autenticado (para excluirlo de resultados)
 * @param {string} query - Texto de búsqueda
 * @returns {Promise<Array>} Lista de usuarios encontrados
 */
export const buscarUsuarios = async (usuarioId, query) => {
    try {
        const response = await axios.get(`${API_URL}`+usuarioId+`/buscar?q=`+query, {
            headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json"
            }
        });
        return response.data;
    } catch (error) {
        if (error.response?.status === 404) {
            return [];
        }
        throw error.response?.data || error.message;
    }
};
