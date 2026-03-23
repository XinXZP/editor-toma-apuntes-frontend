import axios from "axios";

const API_URL = "http://localhost:8080/api/tfg-editor/usuario"; // Tu backend Spring Boot

export const registrarUsuario = async (usuario) => {
    try {
        /*const response = await axios.post(`${API_URL}/registro`, usuario);
        return response.data;*/
        await axios.post(`${API_URL}/registro`, usuario);
    } catch (error) {
        throw error.response?.data || error.message;
    }
};

export const loginUsuario = async (usuario) => {
    try {
        const response = await axios.post(`${API_URL}/login`, usuario);
        const data = response.data;
        localStorage.setItem("token", data.token);
        localStorage.setItem("usuario_nombre", data.usuario_nombre);
        localStorage.setItem("usuario_id", data.usuario_id);
        return data.usuario_id;
    } catch (error) {
        throw error.response?.data || error.message;
    }
};