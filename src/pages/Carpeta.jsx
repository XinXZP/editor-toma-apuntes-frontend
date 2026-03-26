import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {obtenerCarpetas} from "../services/carpetaService.jsx";
import {obtenerDocumentos} from "../services/documentoService.jsx";

export default function Carpeta() {

    const {carpeta_id}  = useParams();
    const usuarioId = localStorage.getItem("usuario_id");
    const navigate = useNavigate();

    const [carpetas, setCarpetas] = useState([]);
    const [documentos, setDocumentos] = useState([]);

    useEffect(() => {
        const fetchData = async () => {
            try {
                const dataCarpeta = await obtenerCarpetas(usuarioId, carpeta_id);
                setCarpetas(dataCarpeta);
                const dataDocumento = await obtenerDocumentos(usuarioId, carpeta_id);
                setDocumentos(dataDocumento);
            } catch (error) {
                console.error(error);
            }
        };

        fetchData();
    }, [carpeta_id]);

    return (
        <div className="container">

            <h2>Contenido carpeta</h2>

            {carpetas.map(c => (
                <div key={c.id} onClick={() => navigate(`/usuario/${usuarioId}/carpeta/${c.id}`)}>
                    📁 {c.titulo}
                </div>
            ))}

            {documentos.map(d => (
                <div key={d.id} onClick={() => navigate(`/usuario/${usuarioId}/documento/${d.id}`)}>
                    📄 {d.titulo}
                </div>
            ))}

        </div>
    );
}