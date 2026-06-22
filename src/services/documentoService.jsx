import axios from "axios";

const API_URL = "http://localhost:8080/api/tfg-editor/usuario/"

const token = sessionStorage.getItem("token");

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

export const obtenerDocumento = async (usuarioId, carpetaId, documentoId) => {
    try {
        const response = await axios.get(`${API_URL}`+usuarioId+'/carpeta/'+carpetaId+'/documento/'+documentoId, {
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

export const obtenerDocumentoPDF = async (usuarioId, carpetaId, documentoId) => {
    try {
        const response = await axios.get(`${API_URL}`+usuarioId+'/carpeta/'+carpetaId+'/documento/'+documentoId+'/PDF', {
            headers: {
                Authorization: `Bearer ${token}`
            },
            responseType: 'blob' // <- Esto es clave
        });
        return response; // Devuelve todo el response, no solo response.data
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
        await axios.put(`${API_URL}`+usuarioId+'/carpeta/'+carpetaId+'/documento/'+documentoId, {nuevoTitulo}, {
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
        await axios.put(`${API_URL}`+usuarioId+'/carpeta/'+carpetaId+'/documento/'+documentoId, {nuevoPadreId}, {
            headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json"
            }
        });
    } catch (error) {
        throw error.response?.data || error.message;
    }
};

export const guardarDocumento = async (usuarioId, carpetaId, documentoId, nuevoContenido) => {
    try {
        await axios.put(`${API_URL}`+usuarioId+'/carpeta/'+carpetaId+'/documento/'+documentoId, {nuevoContenido}, {
            headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json"
            }
        });
    } catch (error) {
        throw error.response?.data || error.message;
    }
};

export const subirImagenDocumento = async (usuarioId, carpetaId, documentoId, formData) => {
    try {
        const response = await axios.post(
            `${API_URL}`+usuarioId+'/carpeta/'+carpetaId+'/documento/'+documentoId+'/imagen',
                formData,
            {
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'multipart/form-data',
                },
            }
        );
        //console.log(response.data);
        return response.data;
    } catch (error) {
        console.error("Error subiendo imagen:", error);
        throw error;
    }
};

export const subirAudioDocumento = async (usuarioId, carpetaId, documentoId, formData) => {
    try {
        const response = await axios.post(
            `${API_URL}`+usuarioId+'/carpeta/'+carpetaId+'/documento/'+documentoId+'/audio',
            formData,
            {
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'multipart/form-data',
                },
            }
        );
        console.log("llamada de subir audio: " + response.data);
        return response.data;
    } catch (error) {
        console.error("Error subiendo audio:", error);
        throw error;
    }
}

export const obtenerPermisoDocumento = async (usuarioId, carpetaId, documentoId) => {
    const token = sessionStorage.getItem('token') || sessionStorage.getItem('jwt');
    const response = await fetch(
        `${API_URL}`+usuarioId+'/carpeta/'+carpetaId+'/documento/'+ documentoId +'/permiso',
        {
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        }
    );
    if (!response.ok) throw new Error('Error al obtener permisos');
    return response.json(); // { permiso: 'LECTURA' | 'EDICION' | 'ADMINISTRACION' | 'PROPIETARIO' }
};