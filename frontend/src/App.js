import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import './App.css';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL || 'http://localhost:8080';

function App() {
  const [screen, setScreen] = useState('home'); // home | create | join | chat
  const [roomCode, setRoomCode] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [username, setUsername] = useState('');
  const [messages, setMessages] = useState([]);
  const [inputMsg, setInputMsg] = useState('');
  const [error, setError] = useState('');
  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(false);

  const stompClientRef = useRef(null);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Disconnect on browser close
  useEffect(() => {
    const handleUnload = () => {
      if (stompClientRef.current && roomCode && username) {
        stompClientRef.current.publish({
          destination: '/app/chat.leave',
          body: JSON.stringify({ roomCode, username }),
        });
        stompClientRef.current.deactivate();
      }
    };
    window.addEventListener('beforeunload', handleUnload);
    return () => window.removeEventListener('beforeunload', handleUnload);
  }, [roomCode, username]);

  const connectToRoom = useCallback((code, name) => {
    const socket = new SockJS(`${BACKEND_URL}/ws`);
    const client = new Client({
      webSocketFactory: () => socket,
      reconnectDelay: 0,
      onConnect: () => {
        setConnected(true);
        setLoading(false);

        client.subscribe(`/topic/room/${code}`, (msg) => {
          const message = JSON.parse(msg.body);
          setMessages((prev) => [...prev, message]);
        });

        client.publish({
          destination: '/app/chat.join',
          body: JSON.stringify({ roomCode: code, username: name }),
        });
      },
      onDisconnect: () => {
        setConnected(false);
      },
      onStompError: () => {
        setError('Connection failed. Please try again.');
        setLoading(false);
      },
    });

    client.activate();
    stompClientRef.current = client;
  }, []);

  const handleCreateRoom = async () => {
    if (!username.trim()) {
      setError('Enter your name first');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${BACKEND_URL}/api/create-room`, { method: 'POST' });
      const data = await res.json();
      setRoomCode(data.code);
      setScreen('chat');
      connectToRoom(data.code, username.trim());
    } catch {
      setError('Could not create room. Is the server running?');
      setLoading(false);
    }
  };

  const handleJoinRoom = async () => {
    if (!username.trim()) { setError('Enter your name'); return; }
    if (joinCode.length !== 4) { setError('Enter a valid 4-digit code'); return; }
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${BACKEND_URL}/api/room/${joinCode}`);
      const data = await res.json();
      if (!data.exists) {
        setError('Room not found. Check the code.');
        setLoading(false);
        return;
      }
      setRoomCode(joinCode);
      setScreen('chat');
      connectToRoom(joinCode, username.trim());
    } catch {
      setError('Could not connect. Is the server running?');
      setLoading(false);
    }
  };

  const sendMessage = () => {
    if (!inputMsg.trim() || !stompClientRef.current) return;
    stompClientRef.current.publish({
      destination: '/app/chat.send',
      body: JSON.stringify({ roomCode, username, content: inputMsg.trim() }),
    });
    setInputMsg('');
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const leaveRoom = () => {
    if (stompClientRef.current) {
      stompClientRef.current.publish({
        destination: '/app/chat.leave',
        body: JSON.stringify({ roomCode, username }),
      });
      stompClientRef.current.deactivate();
    }
    setMessages([]);
    setRoomCode('');
    setJoinCode('');
    setUsername('');
    setConnected(false);
    setScreen('home');
  };

  const formatTime = (ts) => {
    return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  // HOME SCREEN
  if (screen === 'home') {
    return (
      <div className="app">
        <div className="home-container">
          <div className="logo">
            <div className="logo-icon">💬</div>
            <h1>LiveChat</h1>
            <p>Instant rooms. No accounts. Just talk.</p>
          </div>
          <div className="name-input-section">
            <input
              className="input"
              placeholder="Your name"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              maxLength={20}
              onKeyDown={(e) => e.key === 'Enter' && setScreen('join_prompt')}
            />
          </div>
          {error && <div className="error">{error}</div>}
          <div className="home-buttons">
            <button className="btn btn-primary" onClick={() => {
              if (!username.trim()) { setError('Enter your name first'); return; }
              setError('');
              setScreen('creating');
              handleCreateRoom();
            }}>
              ✦ Create Server
            </button>
            <button className="btn btn-secondary" onClick={() => {
              if (!username.trim()) { setError('Enter your name first'); return; }
              setError('');
              setScreen('joining');
            }}>
              → Join Server
            </button>
          </div>
        </div>
      </div>
    );
  }

  // JOIN SCREEN
  if (screen === 'joining') {
    return (
      <div className="app">
        <div className="home-container">
          <div className="logo">
            <h2>Join a Room</h2>
            <p>Enter the 4-digit code</p>
          </div>
          <div className="name-input-section">
            <input
              className="input code-input"
              placeholder="0000"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.replace(/\D/g, '').slice(0, 4))}
              maxLength={4}
              onKeyDown={(e) => e.key === 'Enter' && handleJoinRoom()}
              autoFocus
            />
          </div>
          {error && <div className="error">{error}</div>}
          <div className="home-buttons">
            <button className="btn btn-primary" onClick={handleJoinRoom} disabled={loading}>
              {loading ? 'Connecting...' : '→ Join Chat'}
            </button>
            <button className="btn btn-ghost" onClick={() => { setScreen('home'); setError(''); }}>
              ← Back
            </button>
          </div>
        </div>
      </div>
    );
  }

  // LOADING/CREATING SCREEN
  if (screen === 'creating' && loading) {
    return (
      <div className="app">
        <div className="home-container">
          <div className="logo">
            <div className="spinner">⟳</div>
            <p>Creating your room...</p>
          </div>
        </div>
      </div>
    );
  }

  // CHAT SCREEN
  if (screen === 'chat') {
    return (
      <div className="app chat-app">
        <div className="chat-header">
          <div className="chat-header-left">
            <button className="leave-btn" onClick={leaveRoom}>✕</button>
            <div className="room-info">
              <span className="room-label">Room Code</span>
              <span className="room-code">{roomCode}</span>
            </div>
          </div>
          <div className="chat-header-right">
            <span className={`status-dot ${connected ? 'connected' : 'disconnected'}`}></span>
            <span className="status-text">{connected ? 'Live' : 'Connecting...'}</span>
          </div>
        </div>

        <div className="messages-container">
          {messages.length === 0 && (
            <div className="empty-state">
              Share code <strong>{roomCode}</strong> with friends to start chatting!
            </div>
          )}
          {messages.map((msg, i) => {
            const isMe = msg.username === username;
            const isSystem = msg.type === 'JOIN' || msg.type === 'LEAVE';

            if (isSystem) {
              return (
                <div key={i} className="system-message">
                  {msg.content}
                </div>
              );
            }

            return (
              <div key={i} className={`message ${isMe ? 'message-mine' : 'message-theirs'}`}>
                {!isMe && <div className="message-username">{msg.username}</div>}
                <div className="message-bubble">
                  {msg.content}
                </div>
                <div className="message-time">{formatTime(msg.timestamp)}</div>
              </div>
            );
          })}
          <div ref={messagesEndRef} />
        </div>

        <div className="chat-input-area">
          <input
            className="chat-input"
            placeholder="Type a message..."
            value={inputMsg}
            onChange={(e) => setInputMsg(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={!connected}
          />
          <button
            className="send-btn"
            onClick={sendMessage}
            disabled={!connected || !inputMsg.trim()}
          >
            ➤
          </button>
        </div>
      </div>
    );
  }

  return null;
}

export default App;
