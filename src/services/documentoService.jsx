import axios from "axios";

const API_URL = "http://localhost:8080/api/tfg-editor/usuario/"

const token = localStorage.getItem("token");

export const crearDocumento = async (usuarioId, carpetaId, documento) => {
    try {
        await axios.post(`${API_URL}`+usuarioId+'/carpeta/'+carpetaId+'/documento', documento, {
            headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json"
            }
        });
    } catch (error) {
        throw error.response?.data || error.message;
    }
};

export const obtenerDocumentos = async (usuarioId, carpetaId) => {
    try {
        const response = await axios.get(`${API_URL}`+usuarioId+'/carpeta/'+carpetaId+'/documento', {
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

export const eliminarDocumento = async (usuarioId, carpetaId, documentoId) => {
    try {
        await axios.delete(`${API_URL}`+usuarioId+'/carpeta/'+carpetaId+'/documento/'+documentoId, {
            headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json"
            }
        });
    } catch (error) {
        throw error.response?.data || error.message;
    }
};

export const renombrarDocumento = async (usuarioId, carpetaId, documentoId, nuevoTitulo) => {
    try {
        await axios.put(`${API_URL}`+usuarioId+'/carpeta/'+carpetaId+'/documento/'+documentoId+`?nuevoTitulo=`+nuevoTitulo, null, {
            headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json"
            }
        });
    } catch (error) {
        throw error.response?.data || error.message;
    }
};

export const cambiarPathDocumento = async (usuarioId, carpetaId, documentoId, nuevoPadreId) => {
    try {
        await axios.put(`${API_URL}`+usuarioId+'/carpeta/'+carpetaId+'/documento/'+documentoId+`?nuevoPadreId=`+nuevoPadreId, null, {
            headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json"
            }
        });
    } catch (error) {
        throw error.response?.data || error.message;
    }
};