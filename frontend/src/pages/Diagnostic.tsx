import { useEffect, useState } from 'react';

export default function Diagnostic() {
  const [apiStatus, setApiStatus] = useState('Checking connection...');

  useEffect(() => {
    fetch('https://q3.buildwithlocus.com/api/health')
      .then(response => response.json())
      .then(data => {
        if (data.ok) {
          setApiStatus('API is Connected and Live! 🚀');
        }
      })
      .catch(error => {
        setApiStatus('Failed to connect to API.');
        console.error(error);
      });
  }, []);

  return (
    <div style={{ padding: '2rem', fontFamily: 'serif', color: '#2D1F2E', backgroundColor: '#FAF5F7', minHeight: '100vh' }}>
      <h1>Ready2Care System</h1>
      <p>Backend Status: <strong>{apiStatus}</strong></p>
    </div>
  );
}
