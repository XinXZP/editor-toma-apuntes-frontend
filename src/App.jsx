import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import Registro from "./pages/Registro.jsx";
import './App.css'
import Login from "./pages/Login.jsx";
import Principal from "./pages/Principal.jsx";
import OAuthSuccess from "./pages/OAuthSuccess.jsx";
import Carpeta from "./pages/Carpeta.jsx";
import DocumentoEditor from "./pages/Editor.jsx";
import Editor from "./pages/Editor.jsx";

function App() {
  return (
      <Router>
        <Routes>
          <Route path="/register" element={<Registro />} />
            <Route path="/login" element={<Login />} />
            <Route path="/usuario/:usuario_id/principal" element={<Principal />} />
            <Route path="/usuario/:usuario_id/carpeta/:carpeta_id" element={<Carpeta />} />
            <Route path="/usuario/:usuario_id/documento/:documento_id" element={<Editor />} />
            <Route path="/oauth-success" element={<OAuthSuccess />} />
        </Routes>
      </Router>
  );
}

export default App
