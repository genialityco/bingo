import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { CustomLoading } from "./components/CustomLoading";
import { Layout } from "./components/Layout";
import { RequireOrganizer } from "./components/RequireOrganizer";
import { useAuth } from "./context/AuthContext";
import { HomePage } from "./pages/HomePage";
import { JoinGame } from "./pages/joinView/JoinGame";
import { DemoGame } from "./pages/demoView/DemoGame";
import { OrganizerAuth } from "./pages/authView/OrganizerAuth";
import { PlayerBingoPage } from "./pages/playerBingoView/PlayerBingoPage";
import { OrganizerDashboard } from "./pages/organizerView/OrganizerDashboard";
import CustomizeBingo from "./pages/customizeBingoView/CustomizeBingo";
import { BingoControlPanel } from "./pages/bingoControlPanelView/BingoControlPanel";
import { BingoHistory } from "./pages/historyView/BingoHistory";
import { BingoAddValue } from "./pages/bingoAddValueView/BingoAddValue";
import LotteryMachine from "./pages/lotteryMachineView/LotteryMachine";

// --- Redirecciones de las URLs anteriores (enlaces ya compartidos) ---
const LegacyGame = () => <Navigate to={`/jugar/${useParams().bingoCode}`} replace />;
const LegacyHost = () => (
  <Navigate to={`/organizador/bingos/${useParams().bingoId}/jugar`} replace />
);
const LegacyCustomize = () => {
  const [params] = useSearchParams();
  const id = params.get("bingoId");
  const kind = params.get("isTemplate") === "true" ? "plantillas" : "bingos";
  return <Navigate to={id ? `/organizador/${kind}/${id}/editar` : "/organizador"} replace />;
};

const organizer = (element) => <RequireOrganizer>{element}</RequireOrganizer>;

function App() {
  const { loading } = useAuth();

  if (loading) {
    return <CustomLoading />;
  }

  return (
    <Router>
      <Layout>
        <CustomLoading />
        <Routes>
          <Route path="/" element={<HomePage />} />

          {/* Jugador */}
          <Route path="/jugar" element={<JoinGame />} />
          <Route path="/jugar/:bingoCode" element={<PlayerBingoPage />} />
          {/* Partida de prueba automática (sin cuenta ni servidor) */}
          <Route path="/prueba" element={<DemoGame />} />

          {/* Organizador (también es el anfitrión de sus partidas) */}
          <Route path="/organizador/registro" element={<OrganizerAuth mode="register" />} />
          <Route path="/organizador/ingresar" element={<OrganizerAuth mode="login" />} />
          <Route path="/organizador" element={organizer(<OrganizerDashboard />)} />
          <Route path="/organizador/plantillas/nueva" element={organizer(<CustomizeBingo isTemplate />)} />
          <Route path="/organizador/plantillas/:bingoId/editar" element={organizer(<CustomizeBingo isTemplate />)} />
          <Route path="/organizador/bingos/:bingoId/editar" element={organizer(<CustomizeBingo />)} />
          <Route path="/organizador/bingos/:bingoId/historial" element={organizer(<BingoHistory />)} />
          <Route path="/organizador/bingos/:bingoId/jugar" element={organizer(<BingoControlPanel />)} />

          {/* Formulario público para aportar valores a un bingo (p. ej. empresas de un evento) */}
          <Route path="/bingo/:bingoId/addValue" element={<BingoAddValue />} />

          <Route path="/balotera" element={<LotteryMachine />} />

          {/* URLs anteriores */}
          <Route path="/bingo-game/:bingoCode/:bingoId" element={<LegacyGame />} />
          <Route path="/play-bingo/:bingoId" element={<LegacyHost />} />
          <Route path="/customize-bingo" element={<LegacyCustomize />} />
          <Route path="/list-bingos" element={<Navigate to="/organizador" replace />} />
          <Route path="/lotto-machine" element={<Navigate to="/balotera" replace />} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Layout>
    </Router>
  );
}

export default App;
