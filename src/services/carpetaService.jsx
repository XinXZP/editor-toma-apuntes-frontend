import axios from "axios";

const API_URL = "http://localhost:8080/api/tfg-editor/usuario/";

const token = sessionStorage.getItem("token");

export const crearCarpeta = async (usuarioId, carpeta) => {
    try {
        await axios.post(`${API_URL}`+usuarioId+`/carpeta`, carpeta, {
            headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json"
            }
        });

    } catch (error) {
        throw error.response?.data || error.message;
    }
};

export const obtenerCarpetas = async (usuarioId, carpetaId) => {
    try {
        const response = await axios.get(`${API_URL}`+usuarioId+`/carpeta/`+carpetaId, {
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

export const eliminarCarpeta = async (usuarioId, carpetaId) => {
    try {
        await axios.delete(`${API_URL}`+usuarioId+`/carpeta/`+carpetaId, {
            headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json"
            }
        });

    } catch (error) {
        throw error.response?.data || error.message;
    }
};

export const renombrarCarpeta = async (usuarioId, carpetaId, nuevoTitulo) => {
    try {
        await axios.put(`${API_URL}`+usuarioId+`/carpeta/`+carpetaId+`?nuevoTitulo=`+nuevoTitulo,null, {
            headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json"
            }
        });

    } catch (error) {
        throw error.response?.data || error.message;
    }
};

export const cambiarPathCarpeta = async (usuarioId, carpetaId, nuevoPadreId) => {
    try {
        await axios.put(`${API_URL}`+usuarioId+`/carpeta/`+carpetaId+`?nuevoPadreId=`+nuevoPadreId,null, {
            headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json"
            }
        });

    } catch (error) {
        throw error.response?.data || error.message;
    }
};