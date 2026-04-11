import axios from "axios";

const API_URL = "http://localhost:8080/api/tfg-editor/codigo/"

const token = sessionStorage.getItem("token");

export const ejecutarCodigo =  async (codigo) => {
    try {
        const response = await axios.post(`${API_URL}`+`ejecutar`, codigo,{
            headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json"
            }
        });
        return await response.data;
    } catch (error) {
        throw error.response?.data || error.message;
    }
};

