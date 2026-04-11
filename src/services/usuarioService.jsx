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
        sessionStorage.setItem("token", data.token);
        sessionStorage.setItem("usuario_nombre", data.usuario_nombre);
        sessionStorage.setItem("usuario_id", data.usuario_id);
        //console.log(data.token);
        return data.usuario_id;
    } catch (error) {
        throw error.response?.data || error.message;
    }
};