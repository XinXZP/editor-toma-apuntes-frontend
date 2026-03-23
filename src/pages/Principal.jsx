import { useParams } from "react-router-dom";

export default function Principal() {

    const { usuario_id } = useParams();

    return (
        <div>
            <h1>Bienvenido usuario {usuario_id}</h1>
        </div>
    );
}