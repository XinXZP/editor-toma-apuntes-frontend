import axios from "axios";

const API_URL = "http://localhost:8080/api/tfg-editor/usuario/";

// Función para obtener el token actualizado
const getToken = () => sessionStorage.getItem("token");

export const compartirRecurso = async (usuarioId, dto) => {
    try {
        const response = await axios.post(`${API_URL}${usuarioId}/compartir`, dto, {
            headers: {
                Authorization: `Bearer ${getToken()}`,
                "Content-Type": "application/json"
            }
        });
        return response.data;
    } catch (error) {
        throw error.response?.data || error.message;
    }
};

export const obtenerPermisosRecurso = async (usuarioId, recursoId, tipo) => {
    try {
        const response = await axios.get(`${API_URL}${usuarioId}/compartir/recurso/${recursoId}?tipo=${tipo}`, {
            headers: {
                Authorization: `Bearer ${getToken()}`,
                "Content-Type": "application/json"
            }
        });
        return response.data;
    } catch (error) {
        throw error.response?.data || error.message;
    }
};

export const actualizarPermiso = async (usuarioId, permisoId, nivel) => {
    try {
        const response = await axios.put(`${API_URL}${usuarioId}/compartir/${permisoId}?nivel=${nivel}`, null, {
            headers: {
                Authorization: `Bearer ${getToken()}`,
                "Content-Type": "application/json"
            }
        });
        return response.data;
    } catch (error) {
        throw error.response?.data || error.message;
    }
};

export const revocarPermiso = async (usuarioId, permisoId) => {
    try {
        await axios.delete(`${API_URL}${usuarioId}/compartir/${permisoId}`, {
            headers: {
                Authorization: `Bearer ${getToken()}`,
                "Content-Type": "application/json"
            }
        });
    } catch (error) {
        throw error.response?.data || error.message;
    }
};

export const obtenerCompartidosConmigo = async (usuarioId) => {
    try {
        const response = await axios.get(`${API_URL}${usuarioId}/compartir/conmigo`, {
            headers: {
                Authorization: `Bearer ${getToken()}`,
                "Content-Type": "application/json"
            }
        });
        return response.data;
    } catch (error) {
        throw error.response?.data || error.message;
    }
};

export const buscarUsuarios = async (usuarioId, query) => {
    try {
        const response = await axios.get(`${API_URL}${usuarioId}/buscar?q=${encodeURIComponent(query)}`, {
            headers: {
                Authorization: `Bearer ${getToken()}`,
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


export const obtenerPropietario = async (usuarioId, recursoId, tipoRecurso) => {
    const response = await fetch(
        `${API_URL}${usuarioId}/compartir/recurso/${recursoId}/propietario?tipo=${tipoRecurso}`,
        {
            headers: {
                'Authorization': `Bearer ${sessionStorage.getItem('token')}`
            }
        }
    );

           if (!response.ok) throw new Error("Error al obtener propietario");

    const data = await response.json();  // ← Solo UNA vez
    console.log("propietario nombre:", data.nombrePropietario);  // ← Usar el objeto ya parseado
    return data;
};