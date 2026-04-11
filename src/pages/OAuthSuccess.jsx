import { useEffect } from "react";

export default function OAuthSuccess() {


    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const dto = params.get("dto");

        if (dto) {
            const data = JSON.parse(decodeURIComponent(dto));
            sessionStorage.setItem("token", data.token);
            sessionStorage.setItem("usuario_nombre", data.usuario_nombre);
            sessionStorage.setItem("usuario_id", data.usuario_id);
            //console.log("token: " + data.token + "  nombre: " + data.usuario_nombre + "  id: " + data.usuario_id);

            window.location.href = `/usuario/${data.usuario_id}/carpeta/0`;
        } else {
            console.log("No hay dto");
        }

    }, []);

    return <p>Iniciando sesión con Google...</p>;
}