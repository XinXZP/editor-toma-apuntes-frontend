import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";

export default function Editor() {

    const { documento_id } = useParams();

    const [documento, setDocumento] = useState(null);
    const [contenido, setContenido] = useState("");



    const guardar = () => {
        fetch(`http://localhost:8080/api/documentos/${documento_id}`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                ...documento,
                contenido: contenido
            })
        });
    };

    if (!documento) return <p>Cargando...</p>;

    return (
        <div className="editor-container">

            <h2>{documento.titulo}</h2>

            <textarea
                value={contenido}
                onChange={(e) => setContenido(e.target.value)}
                className="editor"
            />

            <button onClick={guardar}>Guardar</button>

        </div>
    );
}