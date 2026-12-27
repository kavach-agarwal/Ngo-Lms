import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../supabase'
import './Auth.css'
import logo from '../assets/logo.png'

function ResetPassword() {
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [loading, setLoading] = useState(false)

  const navigate = useNavigate()

  async function handleResetPassword(e) {
    e.preventDefault()

    setError('')
    setSuccess('')

    if (!password || !confirmPassword) {
      setError('Please fill in all fields.')
      return
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters long.')
      return
    }

    setLoading(true)

    const { error: updateError } = await supabase.auth.updateUser({
      password
    })

    if (updateError) {
      setLoading(false)
      setError(updateError.message)
      return
    }

    setSuccess('Password updated successfully. Redirecting to login...')

    await supabase.auth.signOut()

    setTimeout(() => {
      navigate('/')
    }, 1500)
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-logo">
          <img
            src={logo}
            alt="Siliguri Parichay Ek Pehchaan Welfare Foundation"
          />
        </div>

        <div className="auth-header">
          <h2>Reset Password</h2>
          <p>Create a new password for your account.</p>
        </div>

        <form className="auth-form" onSubmit={handleResetPassword}>
          {error && <p className="auth-error">{error}</p>}
          {success && <p className="auth-success">{success}</p>}

          <div className="auth-field">
            <label>New Password</label>
            <input
              type="password"
              placeholder="Enter new password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <div className="auth-field">
            <label>Confirm Password</label>
            <input
              type="password"
              placeholder="Confirm new password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </div>

          <button
            type="submit"
            className="auth-submit-btn"
            disabled={loading}
          >
            {loading ? 'Updating Password...' : 'Update Password'}
          </button>
        </form>
      </div>
    </div>
  )
}

export default ResetPassword