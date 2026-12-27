import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../supabase'
import './Auth.css'
import logo from '../assets/logo.png'
import logo2 from '../assets/logo2.png'

const EyeIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
    <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
  </svg>
)

const EyeOffIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88" />
  </svg>
)

function Signup() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const navigate = useNavigate()

  async function handleSignup() {
    setError('')

    // Clear stale token locally right before signing up
    try {
      await supabase.auth.signOut({ scope: 'local' })
    } catch (e) {
      console.error('Error clearing local session:', e)
    }

    const { data: roleData, error: roleError } = await supabase.rpc('check_email_roles_by_email', {
      check_email: email
    })

    if (roleError) {
      setError('Could not verify registration. Please try again.')
      return
    }

    // Safe object guard fallback
    const { isAdmin, isCoordinator, isUser } = roleData || {}

    if (!roleData) {
      setError('You are not registered. Please contact your admin.')
      return
    }

    if (isAdmin) {
      setError('Admin cannot signup from here.')
      return
    }

    if (!isCoordinator && !isUser) {
      setError('You are not registered. Please contact your admin.')
      return
    }

    const { error: authError } = await supabase.auth.signUp({ email, password })

    if (authError) {
      setError(authError.message)
      return
    }

    if (isCoordinator) {
      // If user is a coordinator (with or without teacher role), go to coordinator dashboard.
      // They can switch to teacher from within the coordinator dashboard.
      navigate('/coordinator')
    } else {
      navigate('/user')
    }
  }

  return (
    <div
      className="auth-page"
      style={{
        backgroundImage: `linear-gradient(160deg, rgba(7,16,31,0.40), rgba(7,16,31,0.62)), url(${logo})`
      }}
    >
      <div className="auth-layout">
        <div className="auth-intro">
          <p className="auth-intro-eyebrow">Parichay Ek Pehchaan</p>
          <h1>Welcome to the Learning Management System</h1>
          <p className="auth-intro-text">
            This platform supports Parichay Ek Pehchaan's mission of providing quality
            education to children from underserved communities, giving students a single,
            organized place to access their study material.
          </p>
          <p className="auth-intro-text">
            It replaces the day-to-day reality of sharing lessons over WhatsApp, where
            files and messages get buried over time. Here, volunteers and coordinators can
            upload resources and track progress, while students always know where to find
            what they need.
          </p>
          <p className="auth-intro-text">
            This is only the beginning — the platform will keep growing alongside Parichay,
            with new features to simplify academic management and support every child's
            learning journey.
          </p>
          <div className="auth-intro-credit">
            Designed and developed by <strong>Kavach Agarwal</strong> and{' '}
            <strong>Ansh Sethi</strong>, students of Thapar Institute of Engineering &amp;
            Technology.
          </div>
        </div>

        <div className="auth-card">
          <div className="auth-logo">
            <img src={logo2} alt="Siliguri Parichay Ek Pehchaan Welfare Foundation" />
          </div>
          <div className="auth-header">
            <h2>LMS Signup</h2>
            <p>Create an account to get started.</p>
          </div>
          <div className="auth-form">
            {error && <p className="auth-error">{error}</p>}
            <div className="auth-field">
              <label>Email</label>
              <input
                type="email"
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="auth-field">
              <label>Password</label>
              <div className="password-input-wrapper">
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  onMouseDown={() => setShowPassword(true)}
                  onMouseUp={() => setShowPassword(false)}
                  onMouseLeave={() => setShowPassword(false)}
                  onTouchStart={() => setShowPassword(true)}
                  onTouchEnd={() => setShowPassword(false)}
                  aria-label="Hold to view password"
                >
                  {showPassword ? <EyeOffIcon /> : <EyeIcon />}
                </button>
              </div>
            </div>
            <button onClick={handleSignup} className="auth-submit-btn">Sign Up</button>
          </div>
          <p className="auth-footer">
            Already have account?
            <span onClick={() => navigate('/')} className="auth-link">Login here</span>
          </p>
        </div>
      </div>
    </div>
  )
}

export default Signup