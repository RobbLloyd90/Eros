import React, { useState } from 'react';
import { Fingerprint, ArrowRight, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getBiometricCredential } from '../utils/biometricCredential';
import { GlobalStyles } from './GlobalStyles';

const panelStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: '16px',
  backgroundColor: 'rgba(255, 255, 255, 0.05)',
  padding: '24px',
  borderRadius: '24px',
  border: '1px solid rgba(255, 255, 255, 0.2)',
  backdropFilter: 'blur(12px)'
};
const primaryButtonStyle: React.CSSProperties = {
  minHeight: '44px', backgroundColor: '#fff', color: '#000', border: 'none', padding: '12px',
  borderRadius: '12px', cursor: 'pointer', fontWeight: 'bold', fontFamily: 'inherit'
};
const secondaryButtonStyle: React.CSSProperties = {
  minHeight: '44px', backgroundColor: 'rgba(255, 255, 255, 0.1)', color: '#fff', border: '1px solid rgba(255, 255, 255, 0.2)',
  padding: '12px', borderRadius: '12px', cursor: 'pointer', fontWeight: 'bold', fontFamily: 'inherit'
};
const linkButtonStyle: React.CSSProperties = {
  minHeight: '44px', background: 'none', border: 'none', color: '#fff', cursor: 'pointer', fontSize: '11px',
  fontFamily: 'inherit', textDecoration: 'underline', opacity: 0.7
};

export const LockScreen: React.FC = () => {
  const { users, usersLoaded, loginWithPin, loginWithBiometrics, registerUser } = useAuth();
  const [selectedUser, setSelectedUser] = useState<string | null>(null);
  const [pin, setPin] = useState('');
  // null = not yet manually toggled; falls back to "no saved users" once loaded.
  // Avoids flashing the create-user screen for existing users while storage is still loading.
  const [manualIsCreating, setManualIsCreating] = useState<boolean | null>(null);
  const [newName, setNewName] = useState('');
  const [error, setError] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  // Set when a biometric attempt is cancelled or fails; shows the "try again or use PIN" screen.
  const [biometricFailure, setBiometricFailure] = useState<string | null>(null);

  const userList = Object.values(users);
  const isCreating = manualIsCreating ?? userList.length === 0;

  const handleBiometricLogin = async (userId = selectedUser) => {
    if (!userId || isVerifying) return;
    setError('');
    setBiometricFailure(null);
    setIsVerifying(true);
    const result = await loginWithBiometrics(userId);
    setIsVerifying(false);
    if (!result.success) setBiometricFailure(result.message);
  };

  // Profiles with biometrics open the fingerprint prompt straight away; others go to the PIN form.
  const handleSelectUser = (userId: string) => {
    setSelectedUser(userId);
    setPin('');
    setError('');
    setBiometricFailure(null);
    if (getBiometricCredential(users[userId])) handleBiometricLogin(userId);
  };

  const handleSwitchUser = () => {
    setSelectedUser(null);
    setPin('');
    setError('');
    setBiometricFailure(null);
  };

  const handlePinSubmit = () => {
    if (!selectedUser) return;
    const success = loginWithPin(selectedUser, pin);
    if (!success) setError('Invalid PIN');
  };

  const handleCreate = () => {
    if (newName.length < 2 || pin.length < 4) {
      setError('Name > 2 chars, PIN >= 4 digits.');
      return;
    }
    // Fixed initialization assignment logic to default to aero_g3
    registerUser(newName, pin, 'aero_g3');
    setNewName('');
    setPin('');
    setError('');
    // Return to the sign-in list so the new profile must be explicitly signed into, not auto-logged in.
    setManualIsCreating(false);
  };

  if (!usersLoaded) {
    return (
      <div
        style={{
          height: '100vh',
          width: '100vw',
          backgroundColor: '#060706',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center'
        }}
      />
    );
  }

  return (
    <div
      style={{
        height: '100vh',
        width: '100vw',
        backgroundColor: '#060706',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: "'Quicksand', sans-serif",
        color: '#fff'
      }}
    >
      <GlobalStyles />
      <div
        style={{
          width: '100%',
          maxWidth: '320px',
          padding: '24px',
          display: 'flex',
          flexDirection: 'column',
          gap: '24px'
        }}
      >
        <h1
          style={{
            textAlign: 'center',
            letterSpacing: '2px',
            marginBottom: '12px',
            fontFamily: "'Quicksand', sans-serif",
            fontWeight: 800
          }}
        >
          AERO_G3 SYSTEM CORE
        </h1>

        {isCreating ? (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '16px',
              backgroundColor: 'rgba(255, 255, 255, 0.05)',
              padding: '24px',
              borderRadius: '24px',
              border: '1px solid rgba(255, 255, 255, 0.2)',
              backdropFilter: 'blur(12px)'
            }}
          >
            <h2 style={{ fontSize: '14px', textAlign: 'center', fontWeight: 700 }}>INITIALIZE NEW USER</h2>
            <input
              placeholder="USER DESIGNATION"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              style={{
                backgroundColor: 'rgba(255,255,255,0.1)',
                border: '1px solid rgba(255,255,255,0.2)',
                color: '#fff',
                padding: '12px',
                borderRadius: '12px',
                fontFamily: 'inherit',
                outline: 'none'
              }}
            />
            <input
              placeholder="ACCESS PIN (4+ DIGITS)"
              type="password"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              style={{
                backgroundColor: 'rgba(255,255,255,0.1)',
                border: '1px solid rgba(255,255,255,0.2)',
                color: '#fff',
                padding: '12px',
                borderRadius: '12px',
                fontFamily: 'inherit',
                outline: 'none'
              }}
            />
            {error && <div style={{ color: '#f43f5e', fontSize: '11px', textAlign: 'center' }}>{error}</div>}
            <button
              onClick={handleCreate}
              style={{
                backgroundColor: '#fff',
                color: '#000',
                border: 'none',
                padding: '12px',
                borderRadius: '12px',
                cursor: 'pointer',
                fontWeight: 'bold',
                fontFamily: 'inherit',
                marginTop: '8px'
              }}
            >
              CREATE & ENTER
            </button>
            {userList.length > 0 && (
              <button
                onClick={() => setManualIsCreating(false)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#fff',
                  cursor: 'pointer',
                  fontSize: '11px',
                  fontFamily: 'inherit',
                  textDecoration: 'underline',
                  opacity: 0.7
                }}
              >
                CANCEL
              </button>
            )}
          </div>
        ) : !selectedUser ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <h2 style={{ fontSize: '14px', textAlign: 'center', color: '#aaa' }}>SELECT PROFILE</h2>
            {userList.map((u) => (
              <button
                key={u.id}
                onClick={() => handleSelectUser(u.id)}
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.05)',
                  border: '1px solid rgba(255, 255, 255, 0.2)',
                  color: '#fff',
                  padding: '16px',
                  borderRadius: '16px',
                  cursor: 'pointer',
                  fontSize: '16px',
                  fontFamily: 'inherit',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  backdropFilter: 'blur(12px)'
                }}
              >
                {u.name.toUpperCase()}
                <span style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  {getBiometricCredential(u) && <Fingerprint size={16} aria-label="Biometrics set up" role="img" />}
                  <ArrowRight size={16} />
                </span>
              </button>
            ))}
            <button
              onClick={() => setManualIsCreating(true)}
              style={{
                backgroundColor: 'transparent',
                border: '1px dashed rgba(255, 255, 255, 0.3)',
                color: '#fff',
                padding: '16px',
                borderRadius: '16px',
                cursor: 'pointer',
                fontSize: '12px',
                fontFamily: 'inherit',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                gap: '8px',
                marginTop: '12px',
                opacity: 0.8
              }}
            >
              <UserPlus size={16} /> ADD SECURE USER
            </button>
          </div>
        ) : isVerifying || biometricFailure ? (
          <div role={biometricFailure ? 'alertdialog' : 'status'} aria-live="polite" style={panelStyle}>
            <h2 style={{ fontSize: '14px', textAlign: 'center', fontWeight: 700 }}>
              {users[selectedUser].name.toUpperCase()}
            </h2>
            <div style={{ display: 'flex', justifyContent: 'center', color: biometricFailure ? '#f43f5e' : '#fff' }}>
              <Fingerprint size={40} />
            </div>
            {biometricFailure ? (
              <>
                <div style={{ fontSize: '13px', textAlign: 'center', fontWeight: 700 }}>BIOMETRICS DIDN'T WORK</div>
                <div style={{ color: '#f43f5e', fontSize: '11px', textAlign: 'center' }}>{biometricFailure}</div>
                <button type="button" onClick={() => handleBiometricLogin()} style={primaryButtonStyle}>
                  TRY BIOMETRICS AGAIN
                </button>
                <button type="button" onClick={() => setBiometricFailure(null)} style={secondaryButtonStyle}>
                  USE PIN INSTEAD
                </button>
              </>
            ) : (
              <div style={{ fontSize: '12px', textAlign: 'center', opacity: 0.8 }}>Waiting for biometrics...</div>
            )}
            <button type="button" onClick={handleSwitchUser} style={linkButtonStyle}>
              SWITCH USER
            </button>
          </div>
        ) : (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '16px',
              backgroundColor: 'rgba(255, 255, 255, 0.05)',
              padding: '24px',
              borderRadius: '24px',
              border: '1px solid rgba(255, 255, 255, 0.2)',
              backdropFilter: 'blur(12px)'
            }}
          >
            <h2 style={{ fontSize: '14px', textAlign: 'center', fontWeight: 700 }}>
              AUTH: {users[selectedUser].name.toUpperCase()}
            </h2>
            <input
              autoFocus
              placeholder="ENTER PIN"
              type="password"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handlePinSubmit()}
              style={{
                backgroundColor: 'rgba(255,255,255,0.1)',
                border: '1px solid rgba(255,255,255,0.2)',
                color: '#fff',
                padding: '12px',
                borderRadius: '12px',
                fontFamily: 'inherit',
                outline: 'none',
                textAlign: 'center',
                letterSpacing: '4px',
                fontSize: '18px'
              }}
            />
            {error && <div style={{ color: '#f43f5e', fontSize: '11px', textAlign: 'center' }}>{error}</div>}

            <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
              <button
                onClick={handlePinSubmit}
                style={{
                  flex: 1,
                  backgroundColor: '#fff',
                  color: '#000',
                  border: 'none',
                  padding: '12px',
                  borderRadius: '12px',
                  cursor: 'pointer',
                  fontWeight: 'bold',
                  fontFamily: 'inherit'
                }}
              >
                UNLOCK
              </button>
              {getBiometricCredential(users[selectedUser]) && (
                <button
                  type="button"
                  aria-label="Sign in with biometrics"
                  disabled={isVerifying}
                  onClick={() => handleBiometricLogin()}
                  style={{
                    minWidth: '44px',
                    minHeight: '44px',
                    opacity: isVerifying ? 0.6 : 1,
                    backgroundColor: 'rgba(255, 255, 255, 0.1)',
                    color: '#fff',
                    border: '1px solid rgba(255, 255, 255, 0.2)',
                    padding: '12px',
                    borderRadius: '12px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  <Fingerprint size={20} />
                </button>
              )}
            </div>
            <button
              onClick={handleSwitchUser}
              style={{
                background: 'none',
                border: 'none',
                color: '#fff',
                cursor: 'pointer',
                fontSize: '11px',
                fontFamily: 'inherit',
                textDecoration: 'underline',
                marginTop: '8px',
                opacity: 0.7
              }}
            >
              SWITCH USER
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
