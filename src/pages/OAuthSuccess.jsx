import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

export default function OAuthSuccess() {

    const navigate = useNavigate();

    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const dto = params.get("dto");

        if (dto) {
            const data = JSON.parse(decodeURIComponent(dto));
            localStorage.setItem("token", data.token);
            localStorage.setItem("usuario_nombre", data.usuario_nombre);
            localStorage.setItem("usuario_id", data.usuario_id);
            console.log("token: " + data.token + "  nombre: " + data.usuario_nombre + "  id: " + data.usuario_id);

            navigate(`/userid/${data.usuario_id}/principal`);
        } else {
            console.log("No hay dto");
        }

    }, []);

    return <p>Iniciando sesión con Google...</p>;
}