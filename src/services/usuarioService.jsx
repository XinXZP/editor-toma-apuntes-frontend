import axios from "axios";

const API_URL = "http://localhost:8080/api/tfg-editor/usuario"; // Tu backend Spring Boot

export const registrarUsuario = async (usuario) => {
    try {
        const response = await axios.post(`${API_URL}/registro`, usuario);
        return response.data;
    } catch (error) {
        throw error.response?.data || error.message;
    }
};