import { Routes, Route } from 'react-router-dom'
import Layout from './components/Layout.jsx'
import Home from './pages/Home.jsx'
import Analyser from './pages/Analyser.jsx'
import GameArena from './pages/GameArena.jsx'
import RacerGame from './pages/game-arena/RacerGame.jsx'
import SniperGame from './pages/game-arena/SniperGame.jsx'
import Chatbot from './pages/Chatbot.jsx'
import Reports from './pages/Reports.jsx'
import SummitClimb from './pages/SummitClimb.jsx'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/analyser" element={<Analyser />} />
        <Route path="/game-arena" element={<GameArena />} />
        <Route path="/game-arena/racer" element={<RacerGame />} />
        <Route path="/game-arena/sniper" element={<SniperGame />} />
        <Route path="/game-arena/climb" element={<SummitClimb />} />
        <Route path="/chatbot" element={<Chatbot />} />
        <Route path="/reports" element={<Reports />} />
      </Route>
    </Routes>
  )
}