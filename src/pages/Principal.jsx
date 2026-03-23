import {useNavigate, useParams} from "react-router-dom";
import {useEffect, useState} from "react";
import "./Principal.css";

export default function Principal() {

    const { usuario_id } = useParams();
    const navigate = useNavigate();
    const [showLogoutModal, setShowLogoutModal] = useState(false);

    //se usa para comprobar si después de acceder al sistema y token es invalidado, por tanto se tiene que cerrar sesión
    useEffect(() => {
        const token = localStorage.getItem("token");

        if (!token) {
            navigate("/login");
        }
    }, []);



    return (
        <div>
            <h1>Bienvenido usuario {usuario_id}</h1>

            {/*boton de logout*/}
            <button onClick={() => setShowLogoutModal(true)}>
                Cerrar sesión
            </button>
            {/*interfaz de confirmación de logout*/}
            {showLogoutModal && (
                <div className="modal-overlay">
                    <div className="modal">
                        <p><strong>Cerrar sesión</strong><br/>¿Seguro que quieres salir?</p>

                        <div className="modal-buttons">
                            <button
                                className="btn-cancel"
                                onClick={() => setShowLogoutModal(false)}
                            >
                                Cancelar
                            </button>

                            <button
                                className="btn-confirm"
                                onClick={() => {
                                    localStorage.clear();
                                    navigate("/login");
                                }}
                            >
                                Cerrar sesión
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}