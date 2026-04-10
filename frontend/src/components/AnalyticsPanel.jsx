import React, { useState, useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';

const AnalyticsPanel = () => {
  const [brainState, setBrainState] = useState(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        // Your FastAPI endpoint that returns _current_mood
        const res = await fetch("http://127.0.0.1:7860/api/mood"); 
        const data = await res.json();
        setBrainState(data);
      } catch (err) { console.error("API offline"); }
    };

    const interval = setInterval(fetchData, 500); // Fetch every 500ms
    return () => clearInterval(interval);
  }, []);

  // Format the waves for Recharts
  const chartData = brainState?.waves ? [
    { name: 'Delta', power: brainState.waves.Delta },
    { name: 'Theta', power: brainState.waves.Theta },
    { name: 'Alpha', power: brainState.waves.Alpha },
    { name: 'Beta',  power: brainState.waves.Beta },
    { name: 'Gamma', power: brainState.waves.Gamma },
  ] : [];

  return (
    <div className="analytics-section">
      <h1>Status: {brainState?.mood || "Loading..."}</h1>
      
      {/* Live Waves Chart */}
      <div style={{ height: 300, width: '100%' }}>
        <ResponsiveContainer>
          <BarChart data={chartData}>
            <XAxis dataKey="name" stroke="#fff" />
            <YAxis hide />
            <Tooltip />
            <Bar dataKey="power" fill="#00E5FF" radius={[5, 5, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export default AnalyticsPanel;
