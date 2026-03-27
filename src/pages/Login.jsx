import React, { useState } from "react";
import "./Registro.css";
import { loginUsuario } from "../services/usuarioService.jsx";
import GoogleLogo from '../assets/IconoGoogle.jpg';
import {useNavigate} from "react-router-dom";

export default function Login() {
    const [nombre, setNombre] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    //const [showPassword, setShowPassword] = useState(false);
    const navigate = useNavigate();

    const handleSubmit = async (e) => {
        e.preventDefault();

        try {
            const usuario = {nombre, email, password};
            const usuario_id = await loginUsuario(usuario);
            //alert("Usuario logueado correctamente");
            navigate(`/usuario/${usuario_id}/carpeta/0`);
        } catch (error) {
            alert("Error al loguear usuario: " + error);
        }
    };

    return (
        <div className="container">
            <div className="card">

                <h2>Iniciar sesión</h2>

                <form onSubmit={handleSubmit}>

                    <input
                        type="text"
                        placeholder="Nombre"
                        value={nombre}
                        onChange={(e) => setNombre(e.target.value)}
                        required
                    />

                    <input
                        type={"password"}
                        placeholder="Contraseña"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                    />

                    <button type="submit" className="btn-primary" onClick={() => setEmail("0")}>
                        Iniciar sesión
                    </button>
                </form>

                <p
                    className="text-link"
                    onClick={() => window.location.href = "/register"} // Cambia la ruta si es diferente
                >
                    ¿No tienes cuenta? Regístrate aquí
                </p>

                <div className="divider">o</div>

                <button className="btn-google" onClick={() => window.location.href = "http://localhost:8080/oauth2/authorization/google"}>
                    <img
                        src={GoogleLogo}
                        alt="Google logo"
                        className="google-logo"
                    />
                    Iniciar sesión con Google
                </button>

            </div>
        </div>
    );
}