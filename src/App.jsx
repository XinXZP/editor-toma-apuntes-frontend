import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import Registro from "./pages/Registro.jsx";
import './App.css'

function App() {
  return (
      <Router>
        <Routes>
          <Route path="/register" element={<Registro />} />
        </Routes>
      </Router>
  );
}

export default App
